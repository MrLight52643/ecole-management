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
  message?: string;
}

/**
 * Composant bouton WhatsApp réutilisable
 * Ouvre WhatsApp via wa.me avec la salutation seule, ou le message fourni
 */
export function WhatsAppButton({
  phoneNumber,
  variant = 'outline',
  size = 'sm',
  className = '',
  showText = true,
  message = MESSAGE_PAR_DEFAUT,
}: WhatsAppButtonProps) {
  const handleClick = () => {
    const link = generateWhatsAppLink(phoneNumber, message);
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
