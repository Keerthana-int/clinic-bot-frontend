
import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

import { LEAFLET_CONFIG } from '../../domain/constants';
import { LocationMapProps } from '../../domain/types';

// Fix Leaflet marker icon
const iconUrl = LEAFLET_CONFIG.ICON_URL;
const shadowUrl = LEAFLET_CONFIG.SHADOW_URL;
const DefaultIcon = L.icon({
    iconUrl,
    shadowUrl,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;



const LocationMap = ({ selectedPos, setSelectedPos, defaultCenter }: LocationMapProps) => {
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const mapInstanceRef = useRef<L.Map | null>(null);
    const markerRef = useRef<L.Marker | null>(null);

    // Initialize Map
    useEffect(() => {
        if (!mapContainerRef.current) return;
        if (mapInstanceRef.current) return; // Prevent double init

        const map = L.map(mapContainerRef.current, { zoomControl: false }).setView(
            [defaultCenter.lat, defaultCenter.lng],
            5
        );

        L.control.zoom({ position: 'bottomright' }).addTo(map);

        L.tileLayer(LEAFLET_CONFIG.TILE_LAYER_URL, {
            attribution: LEAFLET_CONFIG.ATTRIBUTION
        }).addTo(map);

        // Click Handler
        map.on('click', (e) => {
            const { lat, lng } = e.latlng;
            setSelectedPos({ lat, lng });
        });

        // Store instance
        mapInstanceRef.current = map;

        // Cleanup
        return () => {
            if (mapInstanceRef.current) {
                mapInstanceRef.current.remove();
                mapInstanceRef.current = null;
            }
        };
    }, []); // Run once on mount

    // Handle updates to selectedPos (Marker & Recenter)
    useEffect(() => {
        const map = mapInstanceRef.current;
        if (!map) return;

        // Explicit icon definition to ensure it loads
        const customIcon = L.icon({
            iconUrl: LEAFLET_CONFIG.ICON_URL,
            shadowUrl: LEAFLET_CONFIG.SHADOW_URL,
            iconSize: [25, 41],
            iconAnchor: [12, 41],
            popupAnchor: [1, -34]
        });

        if (selectedPos) {
            // Update or Create Marker
            if (markerRef.current) {
                markerRef.current.setLatLng([selectedPos.lat, selectedPos.lng]);
                markerRef.current.setIcon(customIcon);
            } else {
                markerRef.current = L.marker([selectedPos.lat, selectedPos.lng], { icon: customIcon }).addTo(map);
            }

            // Fly to location with smart zoom
            // If user is already zoomed in deep (e.g. 18), don't zoom out to 13.
            // If user is far out (e.g. 5), zoom in to 16 (street level).
            const currentZoom = map.getZoom();
            const targetZoom = Math.max(currentZoom, 16);
            map.flyTo([selectedPos.lat, selectedPos.lng], targetZoom);
        } else {
            // Remove marker if positions cleared (optional)
            if (markerRef.current) {
                markerRef.current.remove();
                markerRef.current = null;
            }
        }
    }, [selectedPos]);

    return (
        <div ref={mapContainerRef} style={{ height: '100%', width: '100%' }} />
    );
};

export default LocationMap;
