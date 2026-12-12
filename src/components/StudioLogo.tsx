import React from 'react';

interface StudioLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
  animateHover?: boolean;
}

export const StudioLogo: React.FC<StudioLogoProps> = ({
  size = 'md',
  showText = true,
  className = '',
}) => {
  const iconDimensions = {
    sm: 'w-7 h-7',
    md: 'w-8 h-8 sm:w-9 sm:h-9',
    lg: 'w-10 h-10',
    xl: 'w-12 h-12',
  }[size] || 'w-8 h-8 sm:w-9 sm:h-9';

  const textDimensions = {
    sm: 'text-xs',
    md: 'text-sm sm:text-base',
    lg: 'text-base sm:text-lg',
    xl: 'text-lg sm:text-xl',
  }[size] || 'text-sm sm:text-base';

  return (
    <div className={`inline-flex items-center gap-2 sm:gap-2.5 shrink-0 ${className}`}>
      <div className={`${iconDimensions} shrink-0 relative flex items-center justify-center overflow-hidden rounded-xl transition-transform hover:scale-105`}>
        <img
          src="/assets/aistudio/Gemini_Generated_Image_olernnolernnoler_df347e3a.png"
          alt="TridentPDF Logo"
          className="w-full h-full object-contain"
        />
      </div>
      {showText && (
        <div className="flex flex-col text-left justify-center shrink-0 leading-tight">
          <span
            className={`${textDimensions} font-bold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7] group-hover:text-[#0071E3] dark:group-hover:text-[#0A84FF] transition-colors shrink-0 whitespace-nowrap`}
          >
            TridentPDF
          </span>
        </div>
      )}
    </div>
  );
};


