import { Link } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import Container from '@/components/shared/Container';
import Typography from '@/components/shared/Typography';
import { FileText } from 'lucide-react';

const Terms = () => {
  return (
    <Layout>
      <section className="py-24 bg-gradient-to-b from-background via-neutral-50/50 to-background">
        <Container size="2xl">
          <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="text-center mb-16">
              <div className="inline-flex items-center gap-4 bg-primary/10 backdrop-blur-sm rounded-full px-8 py-4 mb-8 border border-primary/20">
                <FileText className="h-6 w-6 text-primary" />
                <Typography variant="overline" className="text-primary font-bold text-lg tracking-wider">
                  Terms of Service
                </Typography>
              </div>

              <Typography variant="h1" className="text-4xl md:text-5xl lg:text-6xl font-bold leading-tight mb-8">
                Terms of Service
              </Typography>

              <Typography variant="body" className="text-xl text-muted-foreground leading-relaxed">
                Please read these terms carefully before using the Legal Services Facility (LSF) website, the Haki Yangu app, or LSF-operated messaging channels.
              </Typography>
            </div>

            {/* Content */}
            <div className="prose prose-lg max-w-none">
              <div className="bg-white rounded-3xl p-8 md:p-12 shadow-lg border border-neutral-100 space-y-8">
                <div>
                  <Typography variant="h2" className="text-2xl font-bold mb-4">
                    1. Scope &amp; Acceptance
                  </Typography>
                  <Typography variant="body" className="text-muted-foreground">
                    Legal Services Facility (LSF) operates the LSF website, the <strong>Haki Yangu</strong> mobile and web platform, and the <strong>Saada / Haki Yangu AI</strong> automated assistant on our website, app, WhatsApp, Facebook Messenger, and Instagram channels. By accessing or using these services, you agree to these Terms and our <Link to="/privacy" className="underline text-primary">Privacy Policy</Link>.
                  </Typography>
                </div>

                <div>
                  <Typography variant="h2" className="text-2xl font-bold mb-4">
                    2. Legal Information — Not Legal Representation
                  </Typography>
                  <Typography variant="body" className="text-muted-foreground mb-3">
                    Saada / Haki Yangu AI and our rights guides provide general, automated legal information to help people in Tanzania understand their rights and find support. <strong>The automated assistant is not a human lawyer</strong>, and using it does not create an advocate-client relationship. Always verify statutory deadlines, court filings, and binding decisions with a qualified advocate, paralegal, or authorised legal-aid provider.
                  </Typography>
                  <Typography variant="body" className="text-muted-foreground">
                    <strong>Immediate Danger:</strong> Haki Yangu is not an emergency response dispatch service. If you or someone else is in immediate physical danger, use the safest available emergency or safeguarding service (including the Tanzania Child Helpline 116, Police Gender and Children&apos;s Desk, or local authorities).
                  </Typography>
                </div>

                <div>
                  <Typography variant="h2" className="text-2xl font-bold mb-4">
                    3. Service Directory, Matching &amp; Independent Providers
                  </Typography>
                  <Typography variant="body" className="text-muted-foreground">
                    Service availability depends on geographic coverage and provider capacity. Viewing a directory listing, receiving a suggestion, or submitting a help request or referral does not guarantee provider acceptance or a specific legal outcome. Paralegals and partner organisations operate independently under their applicable professional standards and agreements with LSF.
                  </Typography>
                </div>

                <div>
                  <Typography variant="h2" className="text-2xl font-bold mb-4">
                    4. Responsible Use &amp; Account Security
                  </Typography>
                  <Typography variant="body" className="text-muted-foreground">
                    Keep your sign-in credentials private and choose a safe contact method—especially on shared devices. Provide accurate, relevant information and only upload documents you are authorised to share. Impersonation, harassment, spam, automated abuse, or attempting to access another person&apos;s records is prohibited and may result in restricted access. If you believe an access restriction was made in error, contact LSF.
                  </Typography>
                </div>

                <div>
                  <Typography variant="h2" className="text-2xl font-bold mb-4">
                    5. Privacy, Consent &amp; Data Deletion
                  </Typography>
                  <Typography variant="body" className="text-muted-foreground">
                    Personal data is handled in accordance with our <Link to="/privacy" className="underline text-primary">Privacy Policy</Link> and Tanzania&apos;s Personal Data Protection Act, 2022. You may withdraw AI consent or request account and chatbot data deletion at any time via <Link to="/account-deletion" className="underline text-primary">lsftz.org/account-deletion</Link>.
                  </Typography>
                </div>

                <div>
                  <Typography variant="h2" className="text-2xl font-bold mb-4">
                    6. Governing Law &amp; Complaints
                  </Typography>
                  <Typography variant="body" className="text-muted-foreground">
                    These Terms are governed by the laws of the United Republic of Tanzania, without limiting any mandatory statutory rights under Tanzanian law. Materials on this platform are provided in good faith for public legal empowerment.
                  </Typography>
                </div>

                <details className="rounded-2xl border border-primary/20 bg-primary/5 p-5" lang="sw">
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold">
                    Muhtasari kwa Kiswahili (Masharti ya Matumizi)
                  </summary>
                  <div className="mt-3 space-y-3 text-base leading-relaxed text-muted-foreground">
                    <p>
                      Legal Services Facility (LSF) inaendesha tovuti hii, jukwaa la <strong>Haki Yangu</strong>, na msaidizi wa kiotomatiki <strong>Saada / Haki Yangu AI</strong> kwenye tovuti, programu, WhatsApp, Messenger na Instagram.
                    </p>
                    <p>
                      Msaidizi wa AI hutoa taarifa za jumla za kisheria pekee — <strong>si wakili</strong> na hatengenezi uhusiano wa wakili na mteja. Hakikisha muda wa mwisho wa kisheria au maamuzi muhimu kwa wakili au msaidizi wa kisheria aliyethibitishwa. Kwa hatari ya haraka, tumia huduma za dharura au ulinzi (kama 116 au Dawati la Jinsia na Watoto).
                    </p>
                    <p>
                      Linda taarifa zako za kuingia, tumia njia salama ya mawasiliano, na usitumie jukwaa vibaya. Kwa maelezo ya faragha na kufuta taarifa, soma <Link to="/privacy" className="underline text-primary">Sera ya Faragha</Link> na <Link to="/account-deletion" className="underline text-primary">Kufuta Akaunti na Taarifa</Link>.
                    </p>
                  </div>
                </details>

                <div className="bg-primary/5 rounded-2xl p-6 border border-primary/20 mt-8">
                  <Typography variant="body" className="text-muted-foreground">
                    <strong>Last Updated:</strong> December 2026<br />
                    <strong>Contact &amp; Support:</strong> info@lsftz.org · legal@lsftz.org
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

export default Terms;
