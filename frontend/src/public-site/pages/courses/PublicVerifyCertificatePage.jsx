import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ShieldCheck, XCircle } from 'lucide-react';
import { SeoHead } from '../../components/SeoHead';
import * as cApi from '../../../api/endpoints/courses';
import { unwrap } from '../../../api/types';
import { Skeleton } from '../../../shared/components/ui/Skeleton';

export default function PublicVerifyCertificatePage() {
  const { code } = useParams();
  const { t } = useTranslation();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['certificate-verify', code],
    queryFn: async () => unwrap(await cApi.verifyPublicCertificate(code)),
    enabled: Boolean(code),
    retry: false,
  });

  return (
    <>
      <SeoHead title={t('learn.verify_title')} />
      <section className="max-w-2xl mx-auto px-4 py-16">
        <h1 className="text-2xl md:text-3xl font-bold text-navy-900 text-center">{t('learn.verify_title')}</h1>
        <div className="mt-8 card card-body">
          {isLoading ? (
            <Skeleton className="h-24" />
          ) : isError || !data?.valid ? (
            <div className="flex items-start gap-3">
              <XCircle size={22} className="text-danger-600 mt-0.5" />
              <div>
                <div className="font-semibold text-navy-900">{t('learn.verify_invalid')}</div>
                <p className="text-sm text-ink-500 mt-1">{t('learn.verify_invalid_hint')}</p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <ShieldCheck size={22} className="text-success-600 mt-0.5" />
              <div>
                <div className="font-semibold text-navy-900">{t('learn.verify_valid')}</div>
                <div className="text-sm text-ink-600 mt-2 space-y-1">
                  <div><strong>{t('learn.verify_course')}:</strong> {data.course?.title}</div>
                  <div><strong>{t('learn.verify_holder')}:</strong> {data.holder?.name}</div>
                  {data.cle_credit_hours != null && (
                    <div><strong>{t('learn.verify_cle')}:</strong> {data.cle_credit_hours}h</div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
