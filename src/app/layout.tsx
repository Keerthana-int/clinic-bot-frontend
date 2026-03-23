import type { Metadata, Viewport } from "next";
import { Toaster } from "../components/ui/toaster";
import "./globals.css";
import { cn } from "../lib/utils"; // Assuming you have this in @/lib/utils
import { APP_METADATA, APP_VIEWPORT, FONT_PT_SANS, FONT_SOURCE_CODE_PRO } from "../domain/constants";



// 2. Setup metadata
export const metadata: Metadata = APP_METADATA;

// 3. Setup viewport (THIS IS THE KEY FIX for mobile responsiveness)
export const viewport: Viewport = APP_VIEWPORT;

import logger from "../lib/logger";

// 4. Define the RootLayout
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Log on server render
  logger.info("RootLayout: Rendering application layout.");
  return (
    <html lang="en" className={cn(
      "dark h-full", // h-full is critical
      FONT_PT_SANS.variable,
      FONT_SOURCE_CODE_PRO.variable
    )}>

      {/* - h-full is critical here too
        - font-body uses the variable from tailwind.config.js
        - overflow-x-hidden is a fallback to prevent horizontal scroll
      */}
      <body className={cn(
        "font-body antialiased h-full overflow-x-hidden"
      )}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}