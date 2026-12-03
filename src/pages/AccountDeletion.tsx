import { Link } from 'react-router-dom';
import Layout from '@/components/layout/Layout';

export default function AccountDeletion() {
  return (
    <Layout>
      <main className="mx-auto max-w-3xl space-y-7 px-5 py-16">
        <h1 className="text-3xl font-semibold">
          Delete your account or request data deletion
        </h1>
        <p className="text-muted-foreground">
          You can request data deletion even if you no longer have the mobile app, or if you only used the Legal Services Facility (LSF) chatbot on WhatsApp, Facebook Messenger, or Instagram.
        </p>

        <section className="space-y-4 rounded-2xl border border-primary/20 bg-primary/5 p-6">
          <h2 className="text-xl font-semibold">
            1. WhatsApp, Messenger &amp; Instagram chatbot data (No account needed)
          </h2>
          <p>
            To immediately withdraw AI consent and clear your saved chatbot messages on WhatsApp, Messenger, or Instagram, reply with a single word in that chat: <strong>STOP</strong>, <strong>FUTA</strong>, or <strong>ONDOA</strong>.
          </p>
          <p className="text-sm text-neutral-700">
            Older social chatbot messages are also automatically deleted or anonymised after 90 days. To request full deletion of any remaining channel records, email <strong>privacy@lsftz.org</strong> specifying which channel you used (WhatsApp, Messenger, or Instagram).
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border bg-white p-6">
          <h2 className="text-xl font-semibold">
            2. Delete your login and account access (App &amp; Website)
          </h2>
          <p>
            On the mobile app, open <strong>Privacy &amp; Security</strong> → <strong>Delete account</strong>, review the consequences, type <strong>DELETE</strong>, and confirm. On the website, sign in and open your account settings.
          </p>
          <p className="rounded-xl bg-amber-50 p-4 text-sm">
            You will no longer be able to sign in with this account. LSF will retain formal legal-aid case records and audit history where legally required. Deleting login access does not automatically erase every record held by LSF.
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border bg-[#F2F8F6] p-6">
          <h2 className="text-xl font-semibold">
            3. Request full data deletion or get help
          </h2>
          <p>
            Email <strong>privacy@lsftz.org</strong> or <strong>info@lsftz.org</strong>. State whether you want to delete your account, chatbot data, or both, and include your account email or messaging channel so the team can locate your record.
          </p>
          <p className="text-sm text-neutral-700">
            Do not send passwords, sign-in codes, identity documents, or case details in the first message. LSF may ask you to verify your identity through a safe channel. Under Tanzania&apos;s Personal Data Protection Act (2022), we will confirm what has been erased and explain any record that must be legally retained, why, and for how long.
          </p>
          <a
            className="inline-block py-3 font-semibold text-primary underline"
            href="mailto:privacy@lsftz.org?cc=info@lsftz.org&subject=Haki%20Yangu%20account%20and%20data%20deletion"
          >
            Email LSF (privacy@lsftz.org)
          </a>
        </section>

        <details className="rounded-2xl border border-primary/20 bg-primary/5 p-5" lang="sw">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">
            Soma maelekezo kwa Kiswahili (Kufuta Akaunti na Taarifa)
          </summary>
          <div className="mt-3 space-y-3 text-base leading-relaxed text-neutral-700">
            <p>
              <strong>1. WhatsApp, Messenger na Instagram:</strong> Ili kusitisha AI na kufuta mara moja ujumbe wa mazungumzo uliohifadhiwa, tuma neno moja tu kwenye mazungumzo hayo: <strong>FUTA</strong>, <strong>ONDOA</strong> au <strong>STOP</strong>. Ujumbe wa zamani pia hufutwa au kuondolewa utambulisho baada ya siku 90.
            </p>
            <p>
              <strong>2. Akaunti ya Programu na Tovuti:</strong> Kwenye programu ya simu, fungua <strong>Faragha na Usalama</strong> → <strong>Futa akaunti</strong>, kisha andika <strong>DELETE</strong> na uthibitishe.
            </p>
            <p>
              <strong>3. Kuomba kufutwa kwa taarifa zote:</strong> Andika barua pepe kwa <strong>privacy@lsftz.org</strong> au <strong>info@lsftz.org</strong> ukieleza kama unataka kufuta akaunti, taarifa za chatbot au vyote. Usitume neno la siri au kitambulisho kwenye ujumbe wa kwanza. Chini ya Sheria ya Ulinzi wa Taarifa Binafsi ya Tanzania (2022), LSF itathibitisha kilichofutwa na kueleza rekodi yoyote inayopaswa kubaki kisheria.
            </p>
          </div>
        </details>

        <div className="flex flex-wrap gap-6">
          <Link className="inline-block py-3 text-primary underline" to="/privacy">
            Read the Privacy Policy
          </Link>
          <Link className="inline-block py-3 text-primary underline" to="/terms">
            Read the Terms of Service
          </Link>
        </div>
      </main>
    </Layout>
  );
}
