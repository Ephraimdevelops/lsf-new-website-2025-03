import { Link } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import { useLanguage } from '@/providers/LanguageProvider';

export default function AccountDeletion() {
  const { locale } = useLanguage();
  const sw = locale === 'sw';
  return (
    <Layout>
      <main className="mx-auto max-w-3xl space-y-7 px-5 py-12">
        <h1 className="text-3xl font-semibold">
          {sw ? 'Futa akaunti au omba kufutwa kwa taarifa' : 'Delete your account or request data deletion'}
        </h1>
        <p>
          {sw
            ? 'Unaweza kuomba kufutwa kwa taarifa hata kama huna programu kwenye simu tena, au kama ulitumia chatbot ya LSF kwenye WhatsApp, Messenger au Instagram pekee.'
            : 'You can request data deletion even if you no longer have the mobile app, or if you only used the LSF chatbot on WhatsApp, Messenger, or Instagram.'}
        </p>

        <section className="space-y-4 rounded-2xl border border-primary/20 bg-primary/5 p-6">
          <h2 className="text-xl font-semibold">
            {sw ? '1. Ujumbe wa WhatsApp, Messenger na Instagram (Bila akaunti)' : '1. WhatsApp, Messenger & Instagram chatbot data (No account needed)'}
          </h2>
          <p>
            {sw
              ? 'Ili kusitisha AI na kufuta mara moja ujumbe wa mazungumzo uliohifadhiwa kwenye chaneli ya WhatsApp, Messenger au Instagram, tuma neno moja tu kwenye mazungumzo hayo: FUTA, ONDOA au STOP.'
              : 'To immediately withdraw AI consent and clear your saved chatbot messages on WhatsApp, Messenger, or Instagram, reply with a single word in that chat: STOP, FUTA, or ONDOA.'}
          </p>
          <p className="text-sm text-neutral-700">
            {sw
              ? 'Ujumbe wa zamani wa mitandao ya kijamii pia hufutwa au kuondolewa utambulisho kiotomatiki baada ya siku 90. Kwa ombi la kufuta rekodi zote za chaneli yako, tuma barua pepe kwa privacy@lsftz.org ukitaja jukwaa ulilotumia (WhatsApp, Messenger au Instagram).'
              : 'Older social chatbot messages are also automatically deleted or anonymised after 90 days. To request full deletion of any remaining channel records, email privacy@lsftz.org specifying which channel you used (WhatsApp, Messenger, or Instagram).'}
          </p>
        </section>

        <section className="space-y-4 rounded-2xl border bg-white p-6">
          <h2 className="text-xl font-semibold">
            {sw ? '2. Kufuta akaunti ya kuingia (Programu na Tovuti)' : '2. Delete your login and account access (App & Website)'}
          </h2>
          <p>
            {sw
              ? 'Kwenye tovuti, ingia na ufungue mipangilio ya akaunti. Kwenye simu, fungua Faragha. Chagua kufuta akaunti, soma kitakachotokea, andika DELETE, kisha thibitisha.'
              : 'On the website, sign in and open account settings. On mobile, open Privacy. Choose Delete account, read the consequences, type DELETE, then confirm.'}
          </p>
          <p className="rounded-xl bg-amber-50 p-4">
            {sw
              ? 'Hutaweza kuingia kwa akaunti hii tena. LSF itabaki na rekodi za kesi na historia ya mabadiliko inapohitajika kisheria. Kufuta akaunti hakufuti taarifa zote zilizo kwa LSF.'
              : 'You will no longer be able to sign in with this account. LSF will retain formal case records and audit history where legally required. Deleting login access does not automatically erase every record held by LSF.'}
          </p>
          <Link className="inline-block py-3 font-semibold text-primary underline" to="/profile">
            {sw ? 'Fungua mipangilio ya akaunti' : 'Open account settings'}
          </Link>
        </section>

        <section className="space-y-4 rounded-2xl border bg-[#F2F8F6] p-6">
          <h2 className="text-xl font-semibold">
            {sw ? '3. Kuomba kufutwa kwa taarifa au kupata msaada' : '3. Request data deletion or get help'}
          </h2>
          <p>
            {sw
              ? 'Andika kwa privacy@lsftz.org au info@lsftz.org. Eleza kama unataka kufuta akaunti, taarifa za chatbot au vyote. Weka barua pepe au chaneli uliyotumia ili timu itambue ombi lako.'
              : 'Email privacy@lsftz.org or info@lsftz.org. State whether you want to delete your account, chatbot data, or both, and include your account email or messaging channel so the team can locate your record.'}
          </p>
          <p>
            {sw
              ? 'Usitume neno la siri, msimbo wa kuingia, kitambulisho au maelezo ya kesi kwenye ujumbe wa kwanza. LSF inaweza kukuomba uthibitishe kuwa akaunti ni yako.'
              : 'Do not send passwords, sign-in codes, identity documents, or case details in the first message. LSF may ask you to verify your identity through a safe channel.'}
          </p>
          <p>
            {sw
              ? 'Chini ya Sheria ya Ulinzi wa Taarifa Binafsi ya Tanzania (2022), tutakueleza taarifa zilizofutwa na yoyote inayopaswa kubaki kisheria, sababu yake na muda wa kuihifadhi.'
              : 'Under Tanzania’s Personal Data Protection Act (2022), we will confirm what has been erased and explain any record that must be legally retained, why, and for how long.'}
          </p>
          <a
            className="inline-block py-3 font-semibold text-primary underline"
            href="mailto:privacy@lsftz.org?cc=info@lsftz.org&subject=Haki%20Yangu%20account%20and%20data%20deletion"
          >
            {sw ? 'Andika barua pepe kwa LSF (privacy@lsftz.org)' : 'Email LSF (privacy@lsftz.org)'}
          </a>
        </section>

        <div className="flex flex-wrap gap-6">
          <Link className="inline-block py-3 text-primary underline" to="/privacy">
            {sw ? 'Soma sera ya faragha' : 'Read the privacy policy'}
          </Link>
          <Link className="inline-block py-3 text-primary underline" to="/terms">
            {sw ? 'Soma masharti ya matumizi' : 'Read the terms of service'}
          </Link>
        </div>
      </main>
    </Layout>
  );
}
