import { FaFacebookF, FaTwitter, FaLinkedinIn, FaYoutube } from 'react-icons/fa';

const SOCIALS = [
  { key: 'facebook', icon: FaFacebookF, label: 'Facebook', defaultHref: 'https://facebook.com/catchyfinotehig' },
  { key: 'twitter',  icon: FaTwitter,   label: 'Twitter',  defaultHref: 'https://twitter.com/catchyfinote' },
  { key: 'linkedin', icon: FaLinkedinIn,label: 'LinkedIn', defaultHref: 'https://linkedin.com/company/catchyfinote' },
  { key: 'youtube',  icon: FaYoutube,   label: 'YouTube',  defaultHref: 'https://youtube.com/@catchyfinote' },
];

export function SocialLinks({ config }) {
  return (
    <div className="flex gap-3">
      {SOCIALS.map(({ key, icon: Icon, label, defaultHref }) => {
        const href = config?.social?.[key] || defaultHref || '#';
        return (
          <a
            key={key}
            href={href}
            target="_blank"
            rel="noreferrer"
            aria-label={label}
            className="w-9 h-9 rounded-md bg-ink-100 hover:bg-brand-50 flex items-center justify-center text-ink-600 hover:text-brand-700 transition-colors"
          >
            <Icon size={16} />
          </a>
        );
      })}
    </div>
  );
}