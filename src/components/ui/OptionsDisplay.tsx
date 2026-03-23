import React, { useState } from 'react';
import { OptionsDisplayProps } from '../../domain/types';
import { OPTION_COLORS, OPTION_ICONS, LANGUAGE_ISO_MAP, LARGE_FONT_LANGUAGES } from '../../domain/constants';
import { cn } from '../../lib/utils';


export function OptionsDisplay({ options, onSelect, color, language }: OptionsDisplayProps) {
    const [selectedOption, setSelectedOption] = useState<string | null>(null);

    const currentLanguageKey = LANGUAGE_ISO_MAP[(language || 'english').toLowerCase()] || 'en';

    const onSelectOption = (opt: string) => {
        if (selectedOption) return;
        setSelectedOption(opt);
        onSelect(opt);
    };

    return (
        <div className="self-start w-full flex flex-col items-start pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 w-full">
                {options.map((opt, index) => {
                    const fallbackColor = OPTION_COLORS[index % OPTION_COLORS.length];
                    const bgClass = color ? `bg-gradient-to-r ${color}` : fallbackColor.bg;
                    const hoverClass = color ? `hover:bg-gradient-to-r ${color}` : fallbackColor.hover;
                    const circleHoverBorder = color ? `hover:border-${color.split("-")[1]}-500` : `hover:border-${fallbackColor.text.split("-")[1]}-500`; // Tricky, simple hover effect might be safer

                    // Simplified circle hover for dynamic color
                    const circleHoverClass = `hover:border-gray-400`;

                    const icon = OPTION_ICONS[opt as keyof typeof OPTION_ICONS];
                    const isSelected = selectedOption === opt;
                    return (
                        <div className={`${isSelected && 'border border-solid borde-[#3a5099] rounded-xl p-2 '} grid`} key={opt}>
                            <div onClick={() => onSelectOption(opt)} className={`cursor-pointer flex flex-col items-center p-4 rounded-xl shadow-md transform transition-all duration-300 hover:scale-105 hover:shadow-lg ${bgClass}`}>
                                {icon && (<div className={`w-14 h-14 flex items-center justify-center rounded-full mb-2 bg-white border-2 border-gray-200 transition-all duration-300 ${circleHoverClass}`}><img src={icon} alt={opt} className="w-9 h-9" /></div>)}
                                <span className="text-center text-white text-sm font-medium">{opt}</span>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
