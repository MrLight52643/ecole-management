'use client';

import { Button } from '@/components/ui/button';
import { MessageCircle } from 'lucide-react';
import { generateWhatsAppLink } from '@/lib/utils/whatsapp';

const MESSAGE_PAR_DEFAUT = 'السلام عليكم ورحمة الله وبركاته';

interface WhatsAppButtonProps {
  phoneNumber: string;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
  showText?: boolean;
}

/**
 * Composant bouton WhatsApp réutilisable
 * Ouvre WhatsApp avec la salutation seule via wa.me
 */
export function WhatsAppButton({
  phoneNumber,
  variant = 'outline',
  size = 'sm',
  className = '',
  showText = true,
}: WhatsAppButtonProps) {
  const handleClick = () => {
    const link = generateWhatsAppLink(phoneNumber, MESSAGE_PAR_DEFAUT);
    window.open(link, '_blank');
  };

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleClick}
      className={`gap-2 ${className}`}
      type="button"
    >
      <MessageCircle className="h-4 w-4" />
      {showText && 'WhatsApp'}
    </Button>
  );
}
