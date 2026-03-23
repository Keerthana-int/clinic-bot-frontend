import React from 'react';
import { Wifi, WifiOff } from 'lucide-react';
import { cn } from '../../lib/utils';

import { NetworkStatusBannerProps } from '../../domain/types';

// --- Network Status Banner Component ---
export function NetworkStatusBanner({ isOnline, show }: NetworkStatusBannerProps) {
    if (!show) return null;
    return (
        <div className={cn(
            "absolute top-0 left-0 right-0 z-[60] flex items-center justify-center p-2 text-sm font-bold shadow-md transition-all duration-500 transform translate-y-0",
            isOnline ? "bg-green-500 text-white" : "bg-red-500 text-white"
        )}>
            {isOnline ? (
                <span className="flex items-center gap-2"><Wifi className="h-4 w-4" /> Internet Restored. Please click the mic or try again.</span>
            ) : (
                <span className="flex items-center gap-2"><WifiOff className="h-4 w-4" /> No Internet Connection. Reconnecting...</span>
            )}
        </div>
    );
}
