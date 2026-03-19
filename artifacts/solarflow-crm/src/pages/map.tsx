import { useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { useListMapPins } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// Fix for default Leaflet icons in React
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
});

export default function CanvassingMap() {
  const { data: pins } = useListMapPins();
  // Default to a central location, ideally this would use browser geolocation or a setting
  const center: [number, number] = [39.8283, -98.5795]; // Center of US roughly

  return (
    <div className="space-y-6 animate-in fade-in duration-500 h-[calc(100vh-6rem)] flex flex-col">
      <div>
        <h1 className="text-3xl font-display font-bold text-white">Canvassing Map</h1>
        <p className="text-muted-foreground mt-1">Track neighborhoods and door knocks.</p>
      </div>

      <Card className="glass-panel border-white/5 rounded-2xl overflow-hidden flex-1 relative z-0">
        <MapContainer center={center} zoom={4} style={{ height: '100%', width: '100%', background: '#09090b' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" // Dark theme tile layer
          />
          {pins?.map(pin => (
             <Marker key={pin.id} position={[pin.latitude, pin.longitude]}>
               <Popup className="custom-popup">
                 <div className="p-1">
                   <h3 className="font-bold text-slate-900">{pin.address || 'Unknown Address'}</h3>
                   <Badge variant="outline" className="mt-1 disp-not_home uppercase text-[10px]">
                     {pin.status.replace('_', ' ')}
                   </Badge>
                   {pin.notes && <p className="text-xs mt-2 text-slate-600">{pin.notes}</p>}
                 </div>
               </Popup>
             </Marker>
          ))}
        </MapContainer>
        
        {/* Floating Sidebar overlay for pins list */}
        <div className="absolute top-4 right-4 w-80 max-h-[calc(100%-2rem)] bg-background/90 backdrop-blur-xl border border-white/10 rounded-xl shadow-2xl overflow-y-auto z-[400] p-4 hidden lg:block">
           <h3 className="font-display font-bold text-white mb-4">Recent Pins</h3>
           <div className="space-y-3">
             {pins?.slice(0, 10).map(pin => (
               <div key={pin.id} className="p-3 bg-white/5 rounded-lg border border-white/5 hover:bg-white/10 cursor-pointer transition-colors">
                 <p className="text-sm font-medium text-white truncate">{pin.address || 'Location Pin'}</p>
                 <div className="flex justify-between items-center mt-2">
                   <span className="text-[10px] uppercase font-bold text-primary">{pin.status.replace('_', ' ')}</span>
                   <span className="text-[10px] text-muted-foreground">Today</span>
                 </div>
               </div>
             ))}
             {pins?.length === 0 && <p className="text-sm text-muted-foreground">No pins found.</p>}
           </div>
        </div>
      </Card>
      
      {/* Add a global style override for the Leaflet popup to make it fit our theme better, 
          though it's injected in the light DOM context by Leaflet */}
      <style dangerouslySetContent={{__html:`
        .leaflet-popup-content-wrapper { background: #f8fafc; border-radius: 12px; }
        .leaflet-popup-tip { background: #f8fafc; }
      `}} />
    </div>
  );
}
