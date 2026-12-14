import { WordmarkFooter } from '@/components/ui/wordmark-footer';

interface FooterProps {
  onOpenCompliance: (tab: 'notice' | 'rights' | 'consent') => void;
}

export function Footer({ onOpenCompliance }: FooterProps) {
  return (
    <WordmarkFooter
      className="mt-14 border-t border-border [--font-display:system-ui,sans-serif] [--muted-foreground:#535963] dark:[--muted-foreground:#b5becb]"
      name="TridentPDF"
      year={new Date().getFullYear()}
      description="Merge, edit, and sign PDFs in your browser. Most tools run directly on your device."
      columns={[
        { title: 'PDF tools', links: [
          { label: 'Merge PDFs', href: '/merge-pdf' },
          { label: 'Split a PDF', href: '/split-pdf' },
          { label: 'Compress a PDF', href: '/compress-pdf' },
        ] },
        { title: 'Edit & convert', links: [
          { label: 'Edit a PDF', href: '/edit-pdf' },
          { label: 'Sign and fill', href: '/sign-and-fill-pdf' },
          { label: 'Convert a PDF', href: '/pdf-converter' },
        ] },
        { title: 'Support', links: [
          { label: 'Privacy', onClick: () => onOpenCompliance('notice') },
          { label: 'Terms', onClick: () => onOpenCompliance('rights') },
          { label: 'Cookies', onClick: () => {
            window.dispatchEvent(new CustomEvent('open-cookie-preferences'));
          } },
          { label: 'Feedback', onClick: () => window.dispatchEvent(new CustomEvent('open-feedback-modal')) },
        ] },
      ]}
    />
  );
}
