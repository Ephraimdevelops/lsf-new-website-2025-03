"""Download/check selected legal-source editions. Never edits or approves app data.

Run with the bundled Python (pypdf) and the private source-and-guide packet.
Publication identity, source genre and legal currentness are separate findings.
"""
import concurrent.futures
import hashlib
import io
import json
import os
from pathlib import Path
import re
import sys
import tempfile
from datetime import datetime, timezone
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from pypdf import PdfReader

packet = json.loads(Path(sys.argv[1]).read_text())
classification_only = len(sys.argv) == 3 and sys.argv[2] == "--pending-classification"
if len(sys.argv) > 2 and not classification_only:
    raise ValueError("Only --pending-classification is supported")
directory = Path(tempfile.mkdtemp(prefix="haki-source-identities-"))
directory.chmod(0o700)
selected = [row for row in packet["documents"] if row.get("approvalStatus") == "approved" or row["title"] in (
    "Labour Laws Amendments Act", "Constitution of Zanzibar, English government-hosted copy",
    "LSF annual summary report 2022", "LSF annual summary report 2023")]
extra = [
    ("Zanzibar House 2020 constitutional edition", "https://www.zanzibarassembly.go.tz/storage/documents/Workingdocuments/all/1679905323.pdf"),
    ("Labour amendment OSG counterpart", "https://www.osg.go.tz/uploads/documents/sw-1743136891-4%20-%20THE%20LABOUR%20LAWS%20%28AMENDMENTS%29%20ACT%2C%202024%20.pdf"),
    ("LSF public 2023 report candidate", "https://lsftz.org/reportsfiles/Annual%20Summary%20Report%20-%202023.pdf"),
    ("LSF public 2022 report candidate", "https://www.lsftz.org/download-report/LSF%20annual%20summary%20report%202022%20READ%20%281%29%20%281%29.pdf"),
    ("LSF public strategy 2022-2026 candidate", "https://www.lsftz.org/Publicationsfiles/LSF%20STRATEGIC%20PLAN%202022-2026%20%281%29.pdf"),
]
jobs = [(row["title"], kind, row[key]) for row in selected for kind,key in [("stored","sourcePdfUrl"),("publisher","sourceUrl")] if row.get(key)]
jobs += [(title,"additional_publisher",url) for title,url in extra]
if classification_only:
    selected = [row for row in packet["documents"] if row.get("approvalStatus") == "pending" and not row.get("sourceType")]
    jobs = [(row["title"],"stored",row["sourcePdfUrl"]) for row in selected if row.get("sourcePdfUrl")]

def allowed(url):
    p=urlparse(url)
    return p.scheme == "https" and not p.username and not p.password and (p.hostname.endswith(".go.tz") or p.hostname in ("lsftz.org","www.lsftz.org","joyous-spaniel-5.convex.cloud"))

def check(job):
    title,kind,url=job
    result={"title":title,"copy":kind,"url":url,"legalApprovalGranted":False}
    try:
        if not allowed(url):
            raise ValueError("Host is outside the fixed review scope")
        with urlopen(Request(url,headers={"User-Agent":"HakiYangu-SourceReview/1.0"}),timeout=20) as response:
            if not allowed(response.url):
                raise ValueError("Redirect is outside the review scope")
            data=response.read(30_000_001)
            result.update(httpStatus=response.status,contentType=response.headers.get("Content-Type"),finalUrl=response.url)
        if len(data)>30_000_000:
            raise ValueError("File exceeds review size bound")
        result.update(bytes=len(data),sha256=hashlib.sha256(data).hexdigest())
        if not data.startswith(b"%PDF-"):
            result["status"]="not_pdf"
            return result
        reader=PdfReader(io.BytesIO(data))
        if reader.is_encrypted:
            raise ValueError("Encrypted source requires manual review")
        texts=[page.extract_text() or "" for page in reader.pages]
        digest=result["sha256"]
        pdf=directory/(digest+".pdf")
        if not pdf.exists():
            pdf.write_bytes(data);pdf.chmod(0o600)
            text=directory/(digest+".txt");text.write_text("\n\f\n".join(texts));text.chmod(0o600)
        normal=re.sub(r"\s+"," "," ".join(texts))
        result.update(status="pdf_parsed",pages=len(reader.pages),extractableCharacters=sum(map(len,texts)),
                      extractionIsNotOcrVerification=True,
                      editionIndicators={
                          "mentions2005":bool(re.search(r"\b2005\b",normal)),
                          "mentionsFourteenthAmendment":bool(re.search(r"14\s*(?:th)?\s+Amendment",normal,re.I)),
                          "mentions2016":bool(re.search(r"\b2016\b",normal)),
                          "mentions2020":bool(re.search(r"\b2020\b",normal)),
                          "mentions2025LabourAmendment":bool(re.search(r"Labour Laws\s*\(Amendments\)\s*Act,?\s*2025",normal,re.I)),
                      })
    except Exception as error:
        result.update(status="fetch_or_parse_failed",errorType=type(error).__name__)
    return result

with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
    records=list(pool.map(check,jobs))
comparisons=[]
for row in selected:
    stored=next((r for r in records if r["title"]==row["title"] and r["copy"]=="stored"),None)
    publisher=next((r for r in records if r["title"]==row["title"] and r["copy"]=="publisher"),None)
    both=bool(stored and publisher and stored.get("status")==publisher.get("status")=="pdf_parsed")
    comparisons.append({"title":row["title"],"bothPdfCopiesParsed":both,"byteIdentical":stored["sha256"]==publisher["sha256"] if both else None})
stamp=datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00","Z")
evidence={"checkedAt":stamp,"scope":"development knowledge document identity and extraction only", "records":records,"comparisons":comparisons,
          "backendWrites":0,"approvalsGranted":0,"currentLawCertified":False,
          "limitations":["A PDF hash/title/date does not establish current law or complete amendments.","Text extraction and first-page inspection do not verify all OCR, tables or figures.","A website upload date or search result is not a constitutional amendment date.","No failed publisher download was silently substituted or marked verified."]}
output=Path("docs/launch/evidence")/(("pending-source-identities-" if classification_only else "essential-source-identities-")+stamp.replace(":","-").replace(".","-")+".json")
output.write_text(json.dumps(evidence,indent=2)+"\n")
print(json.dumps({"evidence":str(output),"privateCopies":str(directory),"checked":len(records),"parsed":sum(r["status"]=="pdf_parsed" for r in records),"nonPdf":sum(r["status"]=="not_pdf" for r in records),"failed":sum(r["status"]=="fetch_or_parse_failed" for r in records)}))
