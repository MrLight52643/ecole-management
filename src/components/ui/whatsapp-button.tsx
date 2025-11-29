'use client';

import { Button } from '@/components/ui/button';
import { MessageCircle } from 'lucide-react';
import { generateWhatsAppLink } from '@/lib/utils/whatsapp';

interface WhatsAppButtonProps {
  phoneNumber: string;
  message: string;
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  className?: string;
  showText?: boolean;
}

/**
 * Composant bouton WhatsApp réutilisable
 * Ouvre WhatsApp avec un message pré-rempli via wa.me
 */
export function WhatsAppButton({
  phoneNumber,
  message,
  variant = 'outline',
  size = 'sm',
  className = '',
  showText = true,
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
