import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import 'leaflet/dist/leaflet.css'; // Still need css
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Input } from './input';
import { Button } from './button';
import { Search, MapPin, Loader2, Check, X, LocateFixed } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Textarea } from './textarea'; // Assuming textarea exists, or use native
import { NOMINATIM_CONFIG, DEFAULT_MAP_CENTER } from '../../domain/constants';
// import L from 'leaflet'; // REMOVE direct import to avoid window error
import { LocationPickerModalProps } from '../../domain/types';

// Dynamic import for the Map component with No SSR
const LocationMap = dynamic(() => import('./LocationMap'), {
    ssr: false,
    loading: () => <div className="h-full w-full flex items-center justify-center bg-gray-900 text-white/50 text-xs">Loading Map...</div>
});



export function LocationPickerModal({ isOpen, onClose, onSelectLocation, gradient }: LocationPickerModalProps) {
    const [query, setQuery] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [locating, setLocating] = useState(false);
    const [searchResults, setSearchResults] = useState<any[]>([]);
    const [selectedPos, setSelectedPos] = useState<{ lat: number; lng: number } | null>(null);
    const [manualAddress, setManualAddress] = useState('');
    const [confirming, setConfirming] = useState(false);
    const [geocoding, setGeocoding] = useState(false);

    // Default center (India)
    const defaultCenter = DEFAULT_MAP_CENTER;
    const gradientClass = gradient || 'from-brand-start to-brand-end';

    // Debounce Query
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedQuery(query);
        }, 800); // 800ms debounce

        return () => clearTimeout(timer);
    }, [query]);

    // Auto Search on Debounce
    useEffect(() => {
        if (!debouncedQuery.trim()) {
            setSearchResults([]);
            return;
        }

        const performSearch = async () => {
            setSearching(true);
            try {
                // Using standard headers to avoid blocking
                const response = await fetch(`${NOMINATIM_CONFIG.SEARCH_URL}?format=jsonv2&q=${encodeURIComponent(debouncedQuery)}&limit=5&addressdetails=1&accept-language=en`, {
                    headers: {
                        'Accept-Language': 'en'
                    }
                });

                if (!response.ok) throw new Error("Network response was not ok");

                const data = await response.json();
                setSearchResults(data || []);
            } catch (e) {
                console.error("Geocoding error:", e);
                // Optionally set an error state here to show in UI
            } finally {
                setSearching(false);
            }
        };
        performSearch();

    }, [debouncedQuery]);


    const fetchReverseGeocode = useCallback(async (lat: number, lng: number) => {
        setGeocoding(true);
        try {
            const response = await fetch(`${NOMINATIM_CONFIG.REVERSE_URL}?format=json&lat=${lat}&lon=${lng}&accept-language=en`, {
                headers: {
                    'Accept-Language': 'en'
                }
            });
            const data = await response.json();
            if (data && data.display_name) {
                setManualAddress(data.display_name);
            }
        } catch (e) {
            console.error("Reverse geocoding error:", e);
        } finally {
            setGeocoding(false);
        }
    }, []);

    const handleLocateMe = useCallback(() => {
        if (!navigator.geolocation) return;
        setLocating(true);
        navigator.geolocation.getCurrentPosition((position) => {
            const { latitude, longitude } = position.coords;
            const pos = { lat: latitude, lng: longitude };
            setSelectedPos(pos);
            fetchReverseGeocode(latitude, longitude);
            setLocating(false);
        }, (error) => {
            console.error("Geolocation error:", error);
            setLocating(false);
        }, { enableHighAccuracy: true });
    }, [fetchReverseGeocode]);

    // Auto-locate on open if no position selected
    useEffect(() => {
        if (isOpen && !selectedPos) {
            handleLocateMe();
        }
    }, [isOpen, selectedPos, handleLocateMe]);

    // Wrapper for setting position from Map Click
    const handleMapSelection = (pos: { lat: number; lng: number } | null) => {
        setSelectedPos(pos);
        if (pos) {
            fetchReverseGeocode(pos.lat, pos.lng);
        }
    };

    const handleResultClick = (result: any) => {
        const pos = { lat: parseFloat(result.lat), lng: parseFloat(result.lon) };
        setSelectedPos(pos);
        setManualAddress(result.display_name); // Set address from result directly
        setSearchResults([]);
    };

    const handleConfirm = () => {
        if (selectedPos) {
            setConfirming(true);
            onSelectLocation(selectedPos.lat, selectedPos.lng, manualAddress);
            setTimeout(() => {
                setConfirming(false);
                onClose();
            }, 500);
        }
    };

    return (
        <DialogPrimitive.Root open={isOpen} onOpenChange={onClose}>
            <DialogPrimitive.Portal>
                <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
                <DialogPrimitive.Content className="fixed left-[50%] top-[50%] z-[100] grid w-[90vw] md:w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 border border-white/10 bg-gray-950 p-0 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] rounded-xl overflow-hidden">

                    <div className={cn("flex flex-col space-y-1.5 text-center sm:text-left p-4", `bg-gradient-to-r ${gradientClass}`)}>
                        <DialogPrimitive.Title className="text-lg font-semibold leading-none tracking-tight text-white">Select Location</DialogPrimitive.Title>
                        <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
                            <X className="h-4 w-4 text-white" />
                            <span className="sr-only">Close</span>
                        </DialogPrimitive.Close>
                    </div>

                    <div className="p-4 space-y-4">
                        {/* Search Bar */}
                        <div className="flex gap-2 relative">
                            <div className="relative flex-1">
                                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/50" />
                                <Input
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Type to search..."
                                    className="pl-9 h-9 bg-white/5 border-white/10 text-xs text-white placeholder:text-white/30"
                                />
                                {searching && <div className="absolute right-3 top-1/2 -translate-y-1/2"><Loader2 className="h-3 w-3 animate-spin text-white/50" /></div>}
                            </div>

                            <Button
                                onClick={handleLocateMe}
                                type="button"
                                disabled={locating}
                                className={cn("h-9 w-9 p-0 shrink-0 border border-white/10 bg-white/5 hover:bg-white/10 text-white/70 hover:text-white")}
                                title="Use Current Location"
                            >
                                {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <LocateFixed className="h-4 w-4" />}
                            </Button>

                            {/* Search Results Dropdown */}
                            {searchResults.length > 0 && (
                                <div className="absolute top-10 left-0 right-0 bg-gray-900 border border-white/10 rounded-md z-[2000] shadow-xl max-h-[150px] overflow-y-auto">
                                    {searchResults.map((res: any, idx: number) => (
                                        <div
                                            key={idx}
                                            onClick={() => handleResultClick(res)}
                                            className="p-2 text-[10px] hover:bg-white/10 cursor-pointer border-b border-white/5 last:border-0 truncate text-white/80"
                                        >
                                            {res.display_name}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Map Container */}
                        <div className="h-[250px] w-full rounded-md overflow-hidden relative border border-white/10 shadow-inner">
                            {isOpen && (
                                <LocationMap
                                    selectedPos={selectedPos}
                                    setSelectedPos={handleMapSelection}
                                    defaultCenter={defaultCenter}
                                />
                            )}

                            {!selectedPos && (
                                <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-[10px] text-white/80 z-[400] pointer-events-none">
                                    Click map to pinpoint
                                </div>
                            )}
                        </div>

                        {/* Address Field */}
                        <div className="space-y-1">
                            <label className="text-[10px] text-white/60 ml-1">Full Address (Edit details like Door No, Floor)</label>
                            <div className="relative">
                                <Textarea
                                    value={manualAddress}
                                    onChange={(e) => setManualAddress(e.target.value)}
                                    placeholder="Address will appear here..."
                                    className="min-h-[60px] bg-white/5 border-white/10 text-xs text-white placeholder:text-white/30 resize-none pr-8"
                                />
                                {geocoding && <div className="absolute right-2 bottom-2"><Loader2 className="h-3 w-3 animate-spin text-white/50" /></div>}
                            </div>
                        </div>

                        {/* Footer Actions */}
                        <div className="flex justify-end gap-2 pt-2">
                            <Button variant="ghost" onClick={onClose} className="h-8 text-xs text-white/50 hover:text-white hover:bg-white/5">
                                Cancel
                            </Button>
                            <Button
                                onClick={handleConfirm}
                                disabled={!selectedPos || confirming}
                                className={cn("h-8 text-xs text-white", `bg-gradient-to-r ${gradientClass} hover:brightness-110`)}
                            >
                                {confirming ? <Check className="h-3 w-3 mr-1" /> : <MapPin className="h-3 w-3 mr-1" />}
                                Confirm Location
                            </Button>
                        </div>
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
