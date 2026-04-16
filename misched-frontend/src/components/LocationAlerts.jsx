import React, { useEffect, useState } from "react";
import { api } from "../api";

// Set your campus coordinates:
const CAMPUS = { lat: 51.5074, lng: -0.1278 };
const RADIUS_METERS = 500;

function toRad(x){ return x * Math.PI / 180; }
function distanceMeters(aLat,aLng,bLat,bLng){
  const R = 6371000;
  const dLat = toRad(bLat-aLat);
  const dLng = toRad(bLng-aLng);
  const s1 = Math.sin(dLat/2);
  const s2 = Math.sin(dLng/2);
  const h = s1*s1 + Math.cos(toRad(aLat))*Math.cos(toRad(bLat))*s2*s2;
  return 2*R*Math.atan2(Math.sqrt(h), Math.sqrt(1-h));
}

async function notify(body){
  if (!("Notification" in window)) { alert(body); return; }
  if (Notification.permission === "granted") new Notification("MiSched", { body });
  else if (Notification.permission !== "denied") {
    const p = await Notification.requestPermission();
    if (p === "granted") new Notification("MiSched", { body });
    else alert(body);
  } else {
    alert(body);
  }
}

export default function LocationAlerts() {
  const [status, setStatus] = useState("Location alerts off");

  useEffect(() => {
    if (!navigator.geolocation) {
      setStatus("Geolocation not supported");
      return;
    }

    const watchId = navigator.geolocation.watchPosition(async (pos) => {
      const uLat = pos.coords.latitude;
      const uLng = pos.coords.longitude;
      const d = distanceMeters(uLat, uLng, CAMPUS.lat, CAMPUS.lng);

      if (d <= RADIUS_METERS) {
        setStatus("✅ Near campus (alert sent)");
        try {
          const res = await api.get("/student/next-lecture");
          if (!res.data) {
            await notify("✅ You are near campus. No upcoming lectures found.");
            return;
          }
          const x = res.data;
          await notify(`📚 Next: ${x.module_code} in ${x.room_number} (Floor ${x.floor}) at ${x.start_time}`);
        } catch {
          await notify("✅ Near campus. (Could not load next lecture)");
        }
        navigator.geolocation.clearWatch(watchId); // stop after first alert
      } else {
        setStatus(`Not near campus (distance ~ ${Math.round(d)}m)`);
      }
    }, () => setStatus("Location permission denied"), { enableHighAccuracy: true });

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  return <p style={{color:"#444"}}>{status}</p>;
}