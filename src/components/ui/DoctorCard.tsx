"use client";

import Image from "next/image";
import { Award, Calendar, ChevronRight } from "lucide-react";
import { cn } from "../../lib/utils";
import { useMemo } from "react";
import { DoctorCardProps } from "../../domain/types";
import { DOCTOR_CARD_GRADIENT, LANGUAGE_ISO_MAP } from "../../domain/constants";
import translations from "../../domain/translations.json";

/**
 * A component to display a doctor's profile information,
 * with a green outline and golden inner theme.
 */
const DoctorCard = ({
  doctor,
  onBook,
  onKnowMore,
  isSessionReady = true,
  isBookingInProgress = false,
  color,
  language
}: DoctorCardProps) => {
  const currentLanguageKey = useMemo(() => {
    const iso = LANGUAGE_ISO_MAP[(language || 'english').toLowerCase()] || 'en';
    return (translations as any)[iso] ? iso : 'en';
  }, [language]);
  const t = (translations as any)[currentLanguageKey];

  const handleBookClick = () => {
    onBook(doctor.doctor_name);
  };

  const handleKnowMoreClick = () => {
    const width = 800;
    const height = 600;

    if (typeof window !== "undefined") {
      const left = (window.screen.width / 2) - (width / 2);
      const top = (window.screen.height / 2) - (height / 2);

      window.open(
        doctor.doctor_link,
        'doctorDetails',
        `width=${width},height=${height},top=${top},left=${left},scrollbars=yes,noopener,noreferrer`
      );
    }
  };

  return (
    // --- MODIFIED: Added 'max-w-md' to constrain the card width ---
    <div
      className={`bg-gradient-to-r ${color || DOCTOR_CARD_GRADIENT} text-white rounded-xl p-1 w-full max-w-sm font-sans shadow-lg border border-white/10 transition-all duration-300 hover:shadow-xl hover:shadow-yellow-500/50`}
    >
      <div className="bg-black/70 rounded-lg p-2.5 backdrop-blur-md">
        {/* --- SECTION 1: Top Info --- */}
        <div className="flex space-x-4">
          <div className="flex-shrink-0">
            {/* Photo border matches theme or defaults to green */}
            <Image
              src={doctor.doctor_photo}
              alt={doctor.doctor_name}
              width={56}
              height={56}
              className={cn("h-14 w-14 rounded-full border-2 object-cover",
                color?.includes('orange') ? "border-orange-400" :
                  color?.includes('purple') ? "border-purple-400" :
                    color?.includes('green') ? "border-green-400" :
                      "border-[#1ABFD2]"
              )}
              unoptimized={true}
            />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-xl font-bold text-white/95 font-serif">
              {doctor.doctor_name}
            </h3>
            {/* Dynamic Specialty Text Color */}
            <p className={cn("text-sm font-medium",
              color?.includes('orange') ? "text-orange-300" :
                color?.includes('purple') ? "text-purple-300" :
                  color?.includes('green') ? "text-green-300" :
                    "text-[#1ABFD2]" // Default blue/teal
            )}>
              {doctor.Doctor_Speciality}
            </p>
          </div>
        </div>

        {/* --- SECTION 2: Details --- */}
        <div className="mt-2.5 space-y-1.5 border-t border-white/20 pt-2 text-xs text-white/90">
          <div className="flex items-start gap-2">
            <Award
              size={14}
              className={cn("mt-0.5 flex-shrink-0",
                color?.includes('orange') ? "text-orange-400" :
                  color?.includes('purple') ? "text-purple-400" :
                    color?.includes('green') ? "text-green-400" :
                      "text-[#1ABFD2]"
              )}
            />
            <span>{doctor.Experience}</span>
          </div>
          <div className="flex items-start gap-2">
            <Calendar
              size={14}
              className="mt-0.5 flex-shrink-0 text-green-400"
            />
            <span>{doctor.Availability}</span>
          </div>
        </div>

        {/* --- SECTION 3: Buttons (Color Updated) --- */}
        <div className="mt-2.5 flex items-center justify-center gap-2 flex-wrap border-t border-white/20 pt-2.5">
          {/* Primary "Book Appointment" Button */}
          <button
            onClick={handleBookClick}
            disabled={!isSessionReady || isBookingInProgress}
            className={cn(
              "inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold text-white transition-all duration-300 transform",
              color ? `bg-gradient-to-r ${color} hover:brightness-110` : "bg-green-600 hover:bg-green-500",
              "hover:scale-105",
              "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100",
              "uppercase tracking-wider shadow-md"
            )}
            title={
              !isSessionReady
                ? t.startSessionFirst
                : t.bookAppointment
            }
          >
            {t.bookAppointment}
            <ChevronRight size={14} className="ml-1" />
          </button>

          {/* "Know Your Doctor" Button - Matching Gradient with Light Shading */}
          <button
            onClick={handleKnowMoreClick}
            disabled={isBookingInProgress}
            className={cn(
              "inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold text-white transition-all duration-300 transform",
              color ? `bg-gradient-to-r ${color} opacity-80 hover:opacity-100 hover:scale-105` : "bg-orange-600 hover:bg-orange-500 hover:scale-105",
              "uppercase tracking-wider",
              isBookingInProgress && "opacity-50 cursor-not-allowed"
            )}
            title={t.knowMoreAboutDoctor}
          >
            {t.knowYourDoctor}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DoctorCard;