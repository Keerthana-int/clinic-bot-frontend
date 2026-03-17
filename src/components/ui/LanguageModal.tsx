import React from 'react';
import { cn } from '../../lib/utils';
import { languageData } from '../../domain/constants';
import { LanguageModalProps } from '../../domain/types';

export function LanguageModal({ onLanguageSelect, allowedLanguages, title = "LinQMD", gradient = "from-brand-start to-brand-end", themeName = "Default" }: LanguageModalProps) {
    // Filter and sort languages based on allowedLanguages if provided
    const displayLanguages = React.useMemo(() => {
        if (!allowedLanguages || allowedLanguages.length === 0) {
            return languageData;
        }

        // Create a map for quick access to language objects
        const languageMap = new Map(languageData.map(l => [l.native, l]));

        // Filter and map in the order of allowedLanguages
        const filtered = allowedLanguages
            .map(name => languageMap.get(name))
            .filter((l): l is typeof languageData[0] => !!l);

        return filtered.length > 0 ? filtered : languageData;
    }, [allowedLanguages]);

    // Helper to get dynamic color class based on theme
    const getCardColor = (index: number, defaultColor: string) => {
        if (themeName === "Default") return defaultColor;

        if (themeName === "Blue") {
            const blues = [
                "bg-blue-500", "bg-sky-500", "bg-cyan-500",
                "bg-indigo-500", "bg-blue-600", "bg-sky-600"
            ];
            return blues[index % blues.length];
        }

        if (themeName === "Orange") {
            const oranges = [
                "bg-orange-500", "bg-amber-500", "bg-yellow-500",
                "bg-red-500", "bg-orange-600", "bg-amber-600"
            ];
            return oranges[index % oranges.length];
        }

        if (themeName === "Purple") {
            const purples = [
                "bg-purple-500", "bg-fuchsia-500", "bg-pink-500",
                "bg-violet-500", "bg-purple-600", "bg-fuchsia-600"
            ];
            return purples[index % purples.length];
        }

        if (themeName === "Green") {
            const greens = [
                "bg-green-500", "bg-emerald-500", "bg-teal-500",
                "bg-lime-500", "bg-green-600", "bg-emerald-600"
            ];
            return greens[index % greens.length];
        }

        if (themeName === "Red") {
            const reds = [
                "bg-red-500", "bg-rose-500", "bg-orange-500",
                "bg-red-600", "bg-rose-600", "bg-pink-600"
            ];
            return reds[index % reds.length];
        }

        if (themeName === "Pink") {
            const pinks = [
                "bg-pink-500", "bg-rose-500", "bg-fuchsia-500",
                "bg-pink-600", "bg-rose-600", "bg-red-400"
            ];
            return pinks[index % pinks.length];
        }

        if (themeName === "Teal") {
            const teals = [
                "bg-teal-500", "bg-emerald-500", "bg-cyan-500",
                "bg-teal-600", "bg-emerald-600", "bg-cyan-600"
            ];
            return teals[index % teals.length];
        }

        if (themeName === "Indigo") {
            const indigos = [
                "bg-indigo-500", "bg-violet-500", "bg-blue-500",
                "bg-indigo-600", "bg-violet-600", "bg-purple-600"
            ];
            return indigos[index % indigos.length];
        }

        if (themeName === "Cyan") {
            const cyans = [
                "bg-cyan-500", "bg-sky-500", "bg-teal-500",
                "bg-cyan-600", "bg-sky-600", "bg-blue-400"
            ];
            return cyans[index % cyans.length];
        }

        // Fallback: Use the gradient as a background if no specific logic
        return "";
    };

    return (
        <div className="fixed inset-0 z-50 flex flex-col">
            <div className="bg-white w-full h-full overflow-y-auto flex-grow">
                <div className="max-w-3xl w-full mx-auto min-h-full flex flex-col justify-center p-6 sm:p-8">
                    <h2 className={cn("text-3xl sm:text-4xl font-bold text-center text-slate-600 mb-4 sm:mb-6", themeName !== "Default" && `text-${themeName.toLowerCase()}-600`)}>{title}</h2>
                    <p className="text-lg text-slate-600 text-center mt-2">Choose your language</p>
                    <div className="flex items-center justify-center w-full">
                        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2 sm:gap-3 mt-6">
                            {displayLanguages.map((language, index) => {
                                const cardColorClass = getCardColor(index, language.bgColor);
                                // If cardColorClass is empty (fallback), we use the gradient prop.
                                // Otherwise we use the solid color class.
                                const bgClass = cardColorClass ? cardColorClass : `bg-gradient-to-r ${gradient}`;

                                return (
                                    <div key={language.native}>
                                        <div onClick={() => onLanguageSelect(language.native)} className={cn("group relative overflow-hidden cursor-pointer transition-all duration-300 hover:scale-105 hover:shadow-lg rounded-[--radius]", bgClass)}>
                                            <div className="relative p-3 space-y-1 h-full flex flex-col justify-center items-center text-center sm:min-h-[100px] aspect-[4/3]">
                                                <h3 className="text-lg sm:text-xl font-bold text-white break-words leading-tight w-full">{language.name}</h3>
                                                <p className="text-xs sm:text-sm text-white/90 font-medium break-words leading-tight w-full">{language.native}</p>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </div>
                    <p className="text-xs text-slate-600 text-center mt-6">{title}<br />Doctor Appointment Assistant</p>
                </div>
            </div>
        </div>
    );
}
