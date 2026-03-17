"use client";

import { Play, MapPin } from "lucide-react";
import React, { useState } from "react";
import { Slot, AppointmentCardProps } from "../../domain/types";
import { gradientColorClasses } from "../../domain/constants";
import { ClinicIcon, DoctorIcon, ClockIcon } from "./Icons";





// --- AppointmentCard Component ---

const AppointmentCard = ({
  slots,
  onSelect,
  color, // Accept color prop
  unavailableSlots = []
}: AppointmentCardProps) => {
  // State to track selection
  const [selectedTime, setSelectedTime] = useState<string | null>(null);



  // Get common info from the first slot
  const commonData = slots[0];
  if (!commonData) {
    return null; // Don't render anything if slots array is empty
  }

  const handleSlotSelect = (time: string) => {
    if (selectedTime) return; // Prevent clicking if already selected
    setSelectedTime(time);
    const slot = slots.find(s => s.best_available_slot === time);
    if (slot) onSelect(slot);
  };

  // Determine the card color class: use prop if provided, else pick a random one
  const cardColorClass =
    color ||
    gradientColorClasses[Math.floor(Math.random() * gradientColorClasses.length)];

  return (
    <div
      className={`bg-gradient-to-r ${cardColorClass} text-white rounded-xl p-1 w-full max-w-lg font-sans shadow-lg border border-white/10 transition-all duration-300 hover:shadow-xl`}
    >
      <div className="bg-slate-800/50 rounded-lg p-3 flex items-center justify-between backdrop-blur-sm">
        {/* Left Section */}
        <div className="flex-1 space-y-2 pr-3">
          {/* Clinic */}
          <div className="flex items-start gap-3">
            <div className="text-orange-300/80">
              <ClinicIcon />
            </div>
            <div>
              <p className="text-xs text-orange-200/80">Clinic</p>
              <p className="font-semibold text-base text-white/95 leading-tight">
                {commonData.clinic_name}
              </p>

            </div>
          </div>
          {/* Doctor */}
          <div className="flex items-start gap-3">
            <div className="text-orange-300/80">
              <DoctorIcon />
            </div>
            <div>
              <p className="text-xs text-orange-200/80">Doctor</p>
              <p className="font-semibold text-base text-white/95 leading-tight">
                {commonData.doctor_name}
              </p>
            </div>
          </div>
        </div>

        <div className="w-px bg-white/20 self-stretch mx-1"></div>

        {/* Right Section */}
        <div className="flex flex-col justify-center space-y-2 pl-3 text-center w-36">
          {/* Date */}
          <div className="flex items-center justify-center gap-1.5 text-orange-200">
            <ClockIcon />
            <span className="font-semibold text-white/90 text-sm">
              {commonData.date}
            </span>
          </div>

          {/* Separator */}
          <div className="w-full border-t border-white/20 pt-1.5"></div>

          <p className="text-[10px] uppercase tracking-wider text-orange-200/80 -mb-1">
            Select a slot
          </p>

          {/* Slot Buttons */}
          <div className="flex flex-col space-y-1.5 w-full">
            {slots.map((slot) => {
              const isSelected = selectedTime === slot.best_available_slot;
              const isUnavailable = unavailableSlots.includes(slot.best_available_slot);
              const isDisabled = (selectedTime !== null && !isSelected) || isUnavailable;

              return (
                <button
                  key={slot.best_available_slot}
                  onClick={() => handleSlotSelect(slot.best_available_slot)}
                  disabled={isDisabled || isSelected} // Disable logic
                  className={`
                    w-full py-1.5 px-2 rounded-md flex items-center justify-center text-sm transition-all duration-300
                    ${isSelected
                      ? 'bg-orange-500 text-white ring-2 ring-orange-300 scale-105 shadow-md'
                      : isDisabled
                        ? 'bg-slate-800/40 text-gray-400 opacity-50 cursor-not-allowed grayscale'
                        : 'bg-slate-700/60 text-white/90 hover:bg-orange-500 hover:text-white transform hover:scale-105'
                    }
                  `}
                >
                  {/* Time */}
                  <span className="font-bold">{slot.best_available_slot}</span>


                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AppointmentCard;