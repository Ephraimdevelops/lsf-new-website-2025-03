export type PdfTransfer = { phase: 'uploading' | 'checking'; loaded: number; total: number; percent: number | null };
// Browser byte progress measures transfer only. The server may still be scanning
// the file after the final byte, so 100% never means approved or ready for AI.
export function uploadSourcePdf(url: string, file: Blob, onProgress: (state: PdfTransfer) => void, signal?: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new Error('The file upload was cancelled.')); return; }
    const request = new XMLHttpRequest();
    let settled = false;
    const cleanup = () => signal?.removeEventListener('abort', abort);
    const fail = (error: Error) => { if (settled) return; settled = true; cleanup(); reject(error); };
    const abort = () => { request.abort(); fail(new Error('The file upload was cancelled.')); };
    const progress = (state: PdfTransfer) => { if (!settled && !signal?.aborted) onProgress(state); };
    request.open('POST', url);
    request.setRequestHeader('Content-Type', 'application/pdf');
    request.timeout = 180_000;
    request.upload.onprogress = event => progress({phase:'uploading',loaded:event.loaded,total:event.lengthComputable?event.total:file.size,percent:event.lengthComputable&&event.total>0?Math.min(100,Math.floor(event.loaded/event.total*100)):null});
    request.upload.onload = () => progress({phase:'checking',loaded:file.size,total:file.size,percent:100});
    request.onerror = () => fail(new Error('The file transfer could not be confirmed. Check the recovery list before retrying.'));
    request.ontimeout = () => fail(new Error('The secure upload timed out. Check the recovery list before retrying.'));
    request.onabort = () => fail(new Error('The file upload was cancelled.'));
    request.onload = () => {
      if (settled || signal?.aborted) return;
      if(request.status<200||request.status>=300){fail(new Error(`Secure upload failed (${request.status}). The file was not accepted for indexing.`));return;}
      try{const result=JSON.parse(request.responseText);if(typeof result.storageId!=='string'||!result.storageId)throw new Error('No storage reference');settled=true;cleanup();resolve(result.storageId);}catch{fail(new Error('The upload response was incomplete. Check the recovery list before retrying.'));}
    };
    signal?.addEventListener('abort', abort, { once: true });
    progress({phase:'uploading',loaded:0,total:file.size,percent:0});
    if (signal?.aborted) { abort(); return; }
    request.send(file);
  });
}
