import { useCopy } from "@/i18n/useCopy";
import { useEffect } from 'react';
import { useMutation } from 'convex/react';
import { api } from '../../convex/_generated/api';
import Layout from '../components/layout/Layout';
import Container from '@/components/shared/Container';
import Typography from '@/components/shared/Typography';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Link } from 'react-router-dom';
import {
    Users, GraduationCap, Heart, Shield, Phone, Mail, ArrowRight
} from 'lucide-react';
import ParalegalApplicationForm from '@/components/ParalegalApplicationForm';
import ParalegalIllustration from '@/components/paralegal/ParalegalIllustration';
import { useVisitorId } from '@/hooks/useVisitorId';

const ParalegalSignup = () => {
  const c = useCopy();
    const logEvent = useMutation(api.analytics.logEvent);
    const visitorId = useVisitorId();

    // =====================================================
    // ANALYTICS: Track paralegal page view on mount
    // =====================================================
    useEffect(() => {
        logEvent({
            type: "paralegal_page_view",
            resourceId: "/paralegal-signup",
            resourceType: "recruitment",
            visitorId: visitorId,
        });
    }, [logEvent, visitorId]); // Fire once on mount

    const benefits = [
        { icon: GraduationCap, title: 'Learning', desc: 'Complete the training assigned to your role' },
        { icon: Users, title: 'Community Impact', desc: 'Help people find and follow legal support' },
        { icon: Shield, title: 'Verified Access', desc: 'LSF reviews identity and credentials before work access' },
        { icon: Heart, title: 'Support Network', desc: 'Work with a supervised legal aid network' },
    ];

    return (
        <Layout>
            {/* Civic Hero Section */}
            <section className="bg-[#FAF5F3] py-10 sm:py-16">
                <Container>
                    <div className="grid items-center gap-8 lg:grid-cols-[1fr_240px]">
                        <div>
                            <p className="text-sm font-semibold text-primary">Haki Yangu · LSF</p>
                            <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-tight text-[#2B2027] sm:text-5xl">
                                {c("Become a Community Paralegal")}
                            </h1>
                            <p className="mt-5 max-w-xl text-lg leading-8 text-neutral-600">
                                {c("Help bridge the justice gap in your community. Apply for LSF review and use one account across the website and mobile app.")}
                            </p>
                            <div className="mt-6 flex flex-wrap items-center gap-5">
                                <a href="#apply" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-white hover:bg-primary/90">
                                    {c("Apply to join")}
                                    <ArrowRight size={18} aria-hidden="true" />
                                </a>
                                <Link to="/paralegal-login" className="inline-flex min-h-12 items-center gap-2 font-semibold text-primary underline">
                                    {c("Already approved? Sign in to work")}
                                    <ArrowRight size={18} aria-hidden="true" />
                                </Link>
                            </div>
                        </div>
                        <div className="hidden justify-center lg:flex">
                            <ParalegalIllustration pose="direction" size={200} />
                        </div>
                    </div>
                </Container>
            </section>

            {/* Benefits Section */}
            <section className="bg-white py-12">
                <Container>
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                        {benefits.map((benefit, index) => (
                            <Card key={index} className="rounded-2xl border border-[#e8e5ed] bg-white shadow-none">
                                <CardContent className="pt-6 text-left">
                                    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-[#f3eaf0]">
                                        <benefit.icon className="h-6 w-6 text-primary" />
                                    </div>
                                    <h3 className="mb-2 text-lg font-semibold text-[#292735]">{c(benefit.title)}</h3>
                                    <p className="text-sm leading-6 text-[#6e6879]">{c(benefit.desc)}</p>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </Container>
            </section>

            {/* Application Form Section */}
            <section id="apply" className="bg-[#f5f8f7] py-14">
                <Container>
                    <div className="mx-auto max-w-3xl">
                        <div className="mb-10">
                            <p className="text-xs font-semibold uppercase tracking-wider text-primary">{c("Application")}</p>
                            <Typography variant="h2" className="mt-2 mb-3 text-3xl text-[#292735]">{c("Apply to Become a Paralegal")}</Typography>
                            <Typography variant="body" className="text-[#6e6879]">{c("Complete the form and attach your verification documents. LSF will review your application and show the decision in your account.")}</Typography>
                        </div>

                        {/* THE SECURED FORM COMPONENT */}
                        <div className="rounded-2xl border border-[#e8e5ed] bg-white p-6 sm:p-8">
                            <ParalegalApplicationForm />
                        </div>
                    </div>
                </Container>
            </section>

            {/* Contact Section */}
            <section className="bg-white py-12">
                <Container>
                    <div className="mx-auto max-w-3xl rounded-2xl border border-[#D9E8E3] bg-[#EEF5F3] p-6 sm:p-8">
                        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
                            <div>
                                <Typography variant="h3" className="mb-2 text-xl text-[#292735]">{c("Have Questions?")}</Typography>
                                <Typography variant="body" className="text-sm text-[#46685f]">{c("Contact our paralegal recruitment team for more information.")}</Typography>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <Button asChild variant="outline" className="gap-2 bg-white"><a href="tel:+255222601534">
                                    <Phone className="h-4 w-4" />
                                    +255 22 260 1534
                                </a></Button>
                                <Button asChild variant="outline" className="gap-2 bg-white"><a href="mailto:info@lsftz.org">
                                    <Mail className="h-4 w-4" />
                                    info@lsftz.org
                                </a></Button>
                            </div>
                        </div>
                    </div>
                </Container>
            </section>
        </Layout>
    );
};

export default ParalegalSignup;
