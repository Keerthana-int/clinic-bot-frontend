"use client";

import Image from "next/image";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "../../components/ui/hover-card";
import DoctorCard from "./DoctorCard";

import { DoctorData, DoctorGridProps } from "../../domain/types";
import { cn } from "../../lib/utils";
import { useMemo } from "react";
import { LANGUAGE_ISO_MAP } from "../../domain/constants";
import translations from "../../domain/translations.json";



/**
 * A responsive grid of doctor avatars that grows to a max-height
 * and then scrolls vertically.
 */
const DoctorGrid = ({
  doctors,
  onBook,
  onKnowMore,
  isSessionReady,
  isBookingInProgress = false,
  color,
  language
}: DoctorGridProps) => {
  const currentLanguageKey = useMemo(() => {
    const iso = LANGUAGE_ISO_MAP[(language || 'english').toLowerCase()] || 'en';
    return (translations as any)[iso] ? iso : 'en';
  }, [language]);
  const t = (translations as any)[currentLanguageKey];

  if (!doctors || doctors.length === 0) {
    return (
      <p className="text-center text-gray-400">
        {t.noDoctorsAvailable}
      </p>
    );
  }

  const handleGridItemClick = (doctorName: string) => {
    if (isSessionReady && !isBookingInProgress) {
      onBook(doctorName);
    }
  };

  return (
    // --- MODIFIED: Increased padding to p-6 for better visibility ---
    <div className="max-h-72 w-full overflow-y-auto overflow-x-hidden p-6 rounded-lg bg-gray-200">
      <ul className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4">
        {doctors.map((doctor) => (
          <li
            key={doctor.id || doctor.doctor_name}
            className="flex justify-center" // Center item in its grid cell
          >
            <HoverCard
              openDelay={200}
              closeDelay={100}
            >
              <HoverCardTrigger asChild>
                <div
                  className={cn(
                    "group flex cursor-pointer flex-col items-center gap-2 transition-opacity duration-200 ease-in-out hover:opacity-80 touch-manipulation",
                    (!isSessionReady || isBookingInProgress) &&
                    "opacity-60 cursor-not-allowed"
                  )}
                  onClick={() => handleGridItemClick(doctor.doctor_name)}
                  title={
                    !isSessionReady
                      ? t.startSessionFirst
                      : isBookingInProgress
                        ? t.bookingInProgress
                        : t.bookAppointmentWith.replace('{doctorName}', doctor.doctor_name)
                  }
                >
                  <div
                    className={cn(
                      "h-16 w-16 rounded-full shadow-sm overflow-hidden",
                      // --- Ring offset will use the light gray bg ---
                      "transition-all group-hover:ring-2 group-hover:ring-primary group-hover:ring-offset-2 group-hover:ring-offset-gray-200"
                    )}
                  >
                    <Image
                      src={doctor.doctor_photo}
                      alt={doctor.doctor_name}
                      width={64}
                      height={64}
                      className="h-full w-full object-cover"
                      unoptimized={true}
                    />
                  </div>

                  {/* --- MODIFIED: Text set to dark for visibility --- */}
                  <span className="mt-1 w-28 text-center text-sm font-medium text-slate-800 text-balance leading-tight">
                    {doctor.doctor_name}
                  </span>
                </div>
              </HoverCardTrigger>

              <HoverCardContent
                className="w-auto"
                side="top"
                align="center"
              >
                <DoctorCard
                  doctor={doctor}
                  onBook={onBook}
                  onKnowMore={onKnowMore}
                  isSessionReady={isSessionReady}
                  isBookingInProgress={isBookingInProgress}
                  color={color}
                  language={language}
                />
              </HoverCardContent>
            </HoverCard>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default DoctorGrid;
