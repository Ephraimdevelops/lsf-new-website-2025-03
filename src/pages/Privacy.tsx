import { Link } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import Container from '@/components/shared/Container';
import Typography from '@/components/shared/Typography';
import { Shield, Lock, Eye, Database } from 'lucide-react';

const Privacy = () => {
  return (
    <Layout>
      <section className="py-24 bg-gradient-to-b from-background via-neutral-50/50 to-background">
        <Container size="2xl">
          <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-4 bg-primary/10 backdrop-blur-sm rounded-full px-8 py-4 mb-8 border border-primary/20">
                <Shield className="h-6 w-6 text-primary" />
                <Typography variant="overline" className="text-primary font-bold text-lg tracking-wider">
                  Privacy Policy
                </Typography>
              </div>
              
              <Typography variant="h1" className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight mb-8">
                Your Privacy Matters to Us
              </Typography>
              
              <Typography variant="body" className="text-xl text-muted-foreground leading-relaxed">
                We are committed to protecting your personal information and ensuring transparency in how we collect, use, and safeguard your data.
              </Typography>
            </div>

            <section className="mb-8 rounded-2xl border border-primary/20 bg-primary/5 p-6" aria-labelledby="website-ai-heading">
              <h2 id="website-ai-heading" className="text-xl font-semibold">Temporary website AI chat / Mazungumzo ya AI kwenye tovuti</h2>
              <div lang="en" className="mt-4 space-y-3 text-base leading-relaxed">
                <p>LSF provides this temporary website chat. OpenAI processes your messages and recent conversation context to generate replies. Session records are stored in the application's Convex backend. Avoid unnecessary personal details.</p>
                <p>The chat expires 60 minutes after it starts. It does not access your signed-in cases or link your conversation to WhatsApp, Messenger or other channels. Your messages are not automatically sent to an LSF staff member.</p>
                <p>Clear removes this chat's live messages, saved context and information-correction records, and revokes access. A minimal revocation record may remain until expiry. Closing the chat does not delete it. Expiry prevents further use; scheduled cleanup removes expired live session records.</p>
                <p>Clearing does not promise immediate deletion from processor logs or backups. Cost and security records have separate retention rules. This notice concerns website chat; signed-in cases, recordings and social messages have separate handling.</p>
                <p>You can decline AI processing and use <Link to="/find-help" className="underline">Find Help</Link> instead. For privacy questions, <Link to="/contact" className="underline">contact LSF</Link>.</p>
              </div>
              <details className="mt-5" lang="sw"><summary className="min-h-11 cursor-pointer py-2 font-semibold">Soma kwa Kiswahili</summary><div className="mt-2 space-y-3 text-base leading-relaxed">
                <p>LSF inatoa huduma hii ya muda ya mazungumzo kwenye tovuti. OpenAI huchakata ujumbe na muktadha wa mazungumzo ili kuandaa majibu. Kumbukumbu za mazungumzo huhifadhiwa kwenye mfumo wa Convex wa app. Epuka taarifa binafsi zisizohitajika.</p>
                <p>Mazungumzo yanaisha dakika 60 baada ya kuanza. Hayafikii kesi zako ulizoingia kuziona, wala hayaunganishi mazungumzo haya na WhatsApp, Messenger au chaneli nyingine. Ujumbe hautumwi moja kwa moja kwa mhudumu wa LSF.</p>
                <p>Ukichagua kufuta, ujumbe, muktadha uliokumbukwa na taarifa za marekebisho za mazungumzo haya huondolewa kwenye mfumo hai, na ufikiaji wake huzuiwa. Kumbukumbu ndogo ya kuzuia ufikiaji inaweza kubaki hadi muda uishe. Kufunga mazungumzo hakuyafuti. Muda ukiisha, huwezi kuendelea kuyatumia; kazi ya usafishaji huondoa kumbukumbu zilizoisha muda.</p>
                <p>Kufuta hapa hakuahidi kufutwa mara moja kwenye kumbukumbu za watoa huduma au nakala za akiba. Taarifa za gharama na usalama zina utaratibu tofauti wa kuhifadhiwa. Maelezo haya yanahusu mazungumzo ya tovuti; kesi, rekodi za sauti na ujumbe wa mitandao ya kijamii hushughulikiwa tofauti.</p>
                <p>Unaweza kukataa uchakataji wa AI na kutumia <Link to="/find-help" className="underline">Tafuta Msaada</Link>. Kwa maswali ya faragha, <Link to="/contact" className="underline">wasiliana na LSF</Link>.</p>
              </div></details>
            </section>
            <section className="mb-8 rounded-2xl border border-primary/20 bg-primary/5 p-6" aria-labelledby="deletion-heading">
              <h2 id="deletion-heading" className="text-xl font-semibold">Haki Yangu account and data deletion</h2>
              <p className="mt-3">Find the steps to delete your login or request deletion of your personal data, including what the current account deletion process retains.</p>
              <Link to="/account-deletion" className="mt-3 inline-block min-h-11 py-2 font-semibold text-primary underline">Manage account and data deletion</Link>
            </section>
            {/* Content */}
            <div className="prose prose-lg max-w-none">
              <div className="bg-white rounded-3xl p-8 md:p-12 shadow-lg border border-neutral-100">
                <Typography variant="h2" className="text-2xl font-bold mb-6">
                  Information We Collect
                </Typography>
                <Typography variant="body" className="text-muted-foreground mb-6">
                  We collect information you provide directly to us, such as when you create an account, use our services, or contact us for support.
                </Typography>

                <Typography variant="h2" className="text-2xl font-bold mb-6">
                  How We Use Your Information
                </Typography>
                <Typography variant="body" className="text-muted-foreground mb-6">
                  We use the information we collect to provide, maintain, and improve our services, communicate with you, and ensure the security of our platform.
                </Typography>

                <Typography variant="h2" className="text-2xl font-bold mb-6">
                  Information Sharing
                </Typography>
                <Typography variant="body" className="text-muted-foreground mb-6">
                  We do not sell, trade, or otherwise transfer your personal information to third parties without your consent, except as described in this policy.
                </Typography>

                <Typography variant="h2" className="text-2xl font-bold mb-4">
                  AI Disclosure &amp; Chatbot Consent (WhatsApp, Messenger, Instagram &amp; App)
                </Typography>
                <Typography variant="body" className="text-muted-foreground mb-4">
                  Saada / Haki Yangu AI is an automated legal information assistant operated by Legal Services Facility (LSF) — it is <strong>not a human lawyer</strong> and does not create an advocate-client relationship. Before AI replies on WhatsApp, Messenger, Instagram, the website, or the mobile app, users are asked for explicit consent. You can opt out and clear your saved chat messages at any time by replying <strong>STOP</strong>, <strong>FUTA</strong>, or <strong>ONDOA</strong>, or type <strong>HUMAN</strong> / <strong>MTU</strong> to reach LSF staff.
                </Typography>
                <Typography variant="body" className="text-muted-foreground mb-6">
                  <span lang="sw"><em>Kiswahili:</em> Saada / Haki Yangu AI ni msaidizi wa kiotomatiki wa taarifa za kisheria unaoendeshwa na LSF — <strong>si wakili</strong>. Kabla ya kuanza, mtumiaji huombwa idhini. Unaweza kusitisha na kufuta ujumbe wako muda wowote kwa kuandika <strong>FUTA</strong>, <strong>ONDOA</strong> au <strong>STOP</strong>, au kuandika <strong>MTU</strong> kuongea na timu ya LSF. Ujumbe wa zamani wa mitandao ya kijamii hufutwa/huondolewa utambulisho baada ya siku 90.</span>
                </Typography>

                <Typography variant="h2" className="text-2xl font-bold mb-4">
                  AI Governance, Legal Review &amp; Safeguarding Accountability
                </Typography>
                <Typography variant="body" className="text-muted-foreground mb-4">
                  Every legal statute, guide, and LSF knowledge source used by Saada AI follows a documented approval workflow:
                </Typography>
                <ul className="list-disc pl-6 text-muted-foreground space-y-2 mb-6">
                  <li><strong>System Operation:</strong> LSF manages the Haki Yangu platform, consent records, and 90-day automated chat retention cleanup.</li>
                  <li><strong>Two-Person Legal Approval (<code>legal_reviewer</code>):</strong> Uploaded laws and legal guides cannot go live until reviewed and approved by an authorised legal reviewer or administrator who did not upload the file, with an audit log entry and annual review date.</li>
                  <li><strong>Sensitive GBV &amp; Safe-House Protection:</strong> Safe house (<em>Nyumba Salama</em>) locations under <em>Wizara ya Maendeleo ya Jamii</em> are never disclosed in public AI replies. Urgent GBV or shelter requests receive safe public entry points (116 Helpline, Police Gender Desk, WLAC 0800 780 100, and District Social Welfare Officers) and are flagged for confidential human safeguarding follow-up.</li>
                </ul>

                <Typography variant="h2" className="text-2xl font-bold mb-4">
                  Data Controller &amp; Tanzania Personal Data Protection Act (PDPA, 2022)
                </Typography>
                <Typography variant="body" className="text-muted-foreground mb-4">
                  <strong>Legal Services Facility (LSF)</strong> (Dar es Salaam, United Republic of Tanzania) is the Data Controller responsible for personal data processed through the LSF website, the Haki Yangu mobile application, and LSF-operated messaging channels (WhatsApp, Facebook Messenger, and Instagram). We process personal data in accordance with the <strong>Personal Data Protection Act, 2022 (Cap. 44)</strong> of Tanzania and guidance of the <strong>Personal Data Protection Commission (PDPC)</strong>.
                </Typography>
                <ul className="list-disc pl-6 text-muted-foreground space-y-2 mb-6">
                  <li><strong>Lawful Bases:</strong> Explicit user consent (for AI processing, voice transcription, and third-party referrals), performance of requested legal-aid support, legal/regulatory compliance, and protection of vital interests in urgent safeguarding cases.</li>
                  <li><strong>Contracted Sub-Processors &amp; Cross-Border Transfers:</strong> We use contracted infrastructure providers for hosting and database storage (<strong>Convex</strong>), authentication (<strong>Clerk</strong>), AI processing (<strong>OpenAI</strong>, configured with API zero-training and <code>store: false</code> where supported), mapping (<strong>Mapbox</strong>), and messaging delivery (<strong>Meta Platforms</strong> for WhatsApp, Messenger, and Instagram). Cross-border transfers are protected by contractual safeguards and Tanzania PDPC requirements. We never sell personal data or allow third-party advertising use.</li>
                  <li><strong>Retention Schedule:</strong> Temporary website AI chat sessions expire after <strong>60 minutes</strong> and are cleared by scheduled cleanup; social messaging chatbot records (WhatsApp, Messenger, Instagram) are deleted or anonymised after <strong>90 days</strong> (or immediately upon replying <strong>STOP</strong>, <strong>FUTA</strong>, or <strong>ONDOA</strong>); formal legal-aid case, referral, safeguarding, and audit records are retained only as long as required for legal accountability and donor-safe aggregate reporting.</li>
                  <li><strong>Your Rights under Tanzania PDPA:</strong> You have the right to access, correct, restrict, or request deletion of your personal data, to withdraw consent at any time without affecting access to public directory resources, and to lodge a complaint with LSF or with Tanzania&apos;s <strong>Personal Data Protection Commission (PDPC)</strong>.</li>
                </ul>
                <Typography variant="body" className="text-muted-foreground mb-6">
                  <span lang="sw"><em>Kiswahili (PDPA 2022):</em> <strong>Legal Services Facility (LSF)</strong> ndiyo msimamizi wa taarifa binafsi (Data Controller) chini ya <strong>Sheria ya Ulinzi wa Taarifa Binafsi ya mwaka 2022</strong> ya Tanzania. Una haki ya kuona, kusahihisha, kupinga au kuomba kufutwa kwa taarifa zako, kuondoa idhini wakati wowote, au kuwasilisha malalamiko kwa LSF au <strong>Tume ya Ulinzi wa Taarifa Binafsi (PDPC)</strong>.</span>
                </Typography>

                <Typography variant="h2" className="text-2xl font-bold mb-4">
                  Meta Platform Data (WhatsApp, Messenger &amp; Instagram)
                </Typography>
                <Typography variant="body" className="text-muted-foreground mb-6">
                  When you message LSF on WhatsApp, Facebook Messenger, or Instagram, we receive your channel identifier, message content, and delivery metadata solely to respond to your legal-information query, connect you with verified legal-aid providers, or hand off to LSF human staff when you request it or when safeguarding rules require it. You can withdraw AI consent and clear saved chat messages immediately by replying <strong>STOP</strong>, <strong>FUTA</strong>, or <strong>ONDOA</strong>, or request full data deletion at <Link to="/account-deletion" className="underline text-primary">lsftz.org/account-deletion</Link>.
                </Typography>

                <Typography variant="h2" className="text-2xl font-bold mb-6">
                  Data Security
                </Typography>
                <Typography variant="body" className="text-muted-foreground mb-6">
                  We implement technical and organisational safeguards—including role-based access control, encrypted transport, two-person approval for sensitive administrative actions, and small-cell privacy suppression (&lt;5) in external reports—to protect your personal information against unauthorised access, alteration, disclosure, or destruction.
                </Typography>

                <div className="bg-primary/5 rounded-2xl p-6 border border-primary/20 mt-8">
                  <Typography variant="body" className="text-muted-foreground">
                    <strong>Last Updated:</strong> December 2026<br />
                    <strong>Data Protection Contact:</strong> privacy@lsftz.org · info@lsftz.org<br />
                    <strong>Data Deletion Instructions:</strong> <Link to="/account-deletion" className="underline text-primary">https://lsftz.org/account-deletion</Link>
                  </Typography>
                </div>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </Layout>
  );
};

export default Privacy;
