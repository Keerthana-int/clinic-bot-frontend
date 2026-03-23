import React, { useRef } from "react";
import { Image, FileText, FileSpreadsheet } from "lucide-react";
import { THEME_VARIANTS } from "../../domain/constants";

type UploadType = "image" | "report" | "excel";

import { X } from "lucide-react"; // Import X icon

type UploadPanelProps = {
    setshowUploadPanal: React.Dispatch<React.SetStateAction<boolean>>;
    onFilesSelected: (files: File[]) => void;
    onDone?: () => void;
    files?: File[]; // NEW PROP
    onRemoveFile?: (index: number) => void; // NEW PROP
    gradient?: string; // Dynamic gradient
    primaryColor?: string; // Theme key
};

/* ================= ALLOWED FILE TYPES ================= */

const ALLOWED_FILE_TYPES: Record<UploadType, string[]> = {
    image: [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/svg+xml",
    ],
    report: [
        "image/jpeg", // Allow scanned reports
        "image/jpg",
        "image/png",
        "application/pdf",
        "application/msword",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
    excel: [
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "text/csv",
    ],
};

const UploadPanel: React.FC<UploadPanelProps> = ({
    setshowUploadPanal,
    onFilesSelected,
    onDone,
    files = [],
    onRemoveFile,
    gradient = "from-teal-500 to-emerald-600",
    primaryColor = "teal"
}) => {
    const imageInputRef = useRef<HTMLInputElement | null>(null);
    const reportInputRef = useRef<HTMLInputElement | null>(null);
    const excelInputRef = useRef<HTMLInputElement | null>(null);

    const theme = THEME_VARIANTS[primaryColor] || THEME_VARIANTS["teal"];

    /* ================= HANDLE UPLOAD ================= */

    const handleUpload = (
        event: React.ChangeEvent<HTMLInputElement>,
        type: UploadType
    ): void => {
        const fileList = event.target.files;
        if (!fileList || fileList.length === 0) return;

        const allowedTypes = ALLOWED_FILE_TYPES[type];

        const validFiles: File[] = [];
        const invalidFiles: File[] = [];

        Array.from(fileList).forEach((file) => {
            if (allowedTypes.includes(file.type)) {
                validFiles.push(file);
            } else {
                invalidFiles.push(file);
            }
        });

        if (invalidFiles.length > 0) {

            // you can implement toast 
            alert(
                `Some files are not allowed for ${type} upload:\n` +
                invalidFiles.map((f) => f.name).join(", ")
            );
        }


        if (validFiles.length > 0) {
            onFilesSelected(validFiles);
            // setshowUploadPanal(false); // Can trigger this or stay open for more uploads
        }


        event.target.value = "";
    };

    return (
        <>
            {/* ================= HIDDEN INPUTS ================= */}

            {/* Images */}
            <input
                type="file"
                ref={imageInputRef}
                className="hidden"
                accept=".jpg,.jpeg,.png,.svg"
                multiple
                onChange={(e) => handleUpload(e, "image")}
            />

            {/* Reports & Documents */}
            <input
                type="file"
                ref={reportInputRef}
                className="hidden"
                accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
                onChange={(e) => handleUpload(e, "report")}
            />

            {/* Excel */}
            <input
                type="file"
                ref={excelInputRef}
                className="hidden"
                accept=".xls,.xlsx,.csv"
                onChange={(e) => handleUpload(e, "excel")}
            />

            {/* ================= UI ================= */}

            {/* BACKDROP: Heavy Blur Matches Summary Popup */}
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">

                {/* Upload Panel Container - Compact Popup Size */}
                <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md flex flex-col gap-6 p-6 relative overflow-hidden animate-zoom-in">

                    {/* Header INSIDE the popup */}
                    <div className="text-center pb-2 border-b border-gray-100">
                        <h2 className={`text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r ${gradient}`}>Upload Reports</h2>
                        <p className="text-xs text-gray-400 mt-1">Select files or take photos</p>
                    </div>

                    {/* BUTTONS GRID (2x2) - Now 3 items, maybe adjust grid? keeping 2x2 for layout stability */}
                    <div className="grid grid-cols-2 gap-4">
                        {/* Upload Images */}
                        <button
                            type="button"
                            onClick={() => imageInputRef.current?.click()}
                            className={`flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed ${theme.border} hover:border-gray-400 hover:${theme.bg}/50 transition-all group`}
                        >
                            <div className={`w-14 h-14 bg-gradient-to-br ${gradient} rounded-full flex items-center justify-center shadow-lg ${theme.buttonShadowLight} group-hover:scale-110 transition-transform`}>
                                <Image className="w-7 h-7 text-white" />
                            </div>
                            <div className="text-center">
                                <p className={`text-base font-semibold text-gray-900 group-hover:${theme.titleText}`}>Images</p>
                                <p className="text-xs text-gray-500">JPG, PNG</p>
                            </div>
                        </button>

                        {/* Upload Reports */}
                        <button
                            type="button"
                            onClick={() => reportInputRef.current?.click()}
                            className={`flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed ${theme.border} hover:border-gray-400 hover:${theme.bg}/50 transition-all group`}
                        >
                            <div className={`w-14 h-14 bg-gradient-to-br ${gradient} rounded-full flex items-center justify-center shadow-lg ${theme.buttonShadowLight} group-hover:scale-110 transition-transform`}>
                                <FileText className="w-7 h-7 text-white" />
                            </div>
                            <div className="text-center">
                                <p className={`text-base font-semibold text-gray-900 group-hover:${theme.titleText}`}>Reports</p>
                                <p className="text-xs text-gray-500">PDF, DOC</p>
                            </div>
                        </button>

                        {/* Upload Excel (Replacing Rx) */}
                        <button
                            type="button"
                            onClick={() => excelInputRef.current?.click()}
                            className={`flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed ${theme.border} hover:border-gray-400 hover:${theme.bg}/50 transition-all group`}
                        >
                            <div className={`w-14 h-14 bg-gradient-to-br ${gradient} rounded-full flex items-center justify-center shadow-lg ${theme.buttonShadowLight} group-hover:scale-110 transition-transform`}>
                                <FileSpreadsheet className="w-7 h-7 text-white" />
                            </div>
                            <div className="text-center">
                                <p className={`text-sm font-semibold text-gray-900 group-hover:${theme.titleText}`}>Excel</p>
                                <p className="text-[10px] text-gray-500">XLS, CSV</p>
                            </div>
                        </button>

                    </div>


                    {/* --- ATTACHED FILES GRID --- */}
                    {files.length > 0 && (
                        <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
                            <h4 className="text-xs font-bold text-gray-500 mb-3 uppercase tracking-wide">Attached Files ({files.length})</h4>
                            <div className="grid grid-cols-2 gap-3 max-h-[160px] overflow-y-auto pr-1">
                                {files.map((file, idx) => (
                                    <div key={idx} className={`relative flex items-center gap-3 bg-white border border-gray-200 shadow-sm rounded-xl p-3 text-sm text-gray-700 group hover:${theme.border} transition-colors`}>
                                        <div className={`w-8 h-8 rounded-lg ${theme.bg} flex items-center justify-center flex-shrink-0 ${theme.iconText}`}>
                                            <FileText className="w-4 h-4" />
                                        </div>
                                        <div className="overflow-hidden">
                                            <p className="truncate font-medium text-gray-900">{file.name}</p>
                                            <p className="text-[10px] text-gray-400">{(file.size / 1024).toFixed(0)} KB</p>
                                        </div>
                                        <button
                                            onClick={() => onRemoveFile && onRemoveFile(idx)}
                                            className="absolute -top-2 -right-2 w-6 h-6 bg-red-100 text-red-500 rounded-full flex items-center justify-center hover:bg-red-500 hover:text-white transition-colors shadow-sm"
                                            title="Remove file"
                                        >
                                            <X className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* DONE BUTTON */}
                    <div className="pt-4">
                        <button
                            onClick={() => {
                                setshowUploadPanal(false);
                                if (onDone) onDone();
                            }}
                            className={`w-full py-4 bg-gradient-to-r ${gradient} hover:opacity-90 text-white rounded-2xl text-lg font-bold transition-all shadow-xl ${theme.buttonShadowLight} active:scale-[0.98] flex items-center justify-center gap-2`}
                        >
                            <span>Done & Continue</span>
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
};

export default UploadPanel;
