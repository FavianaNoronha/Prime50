// The first area's hospitals, read from their own websites on 27 December 2026. Nobody has rung them yet.
// Nothing here is shown as checked. A phone number reaches the SOS screen only after our desk has rung it, on the Areas page.
import type { City } from "@prisma/client";

export interface ListedHospital { name: string; city: City; address: string; lat?: number; lng?: number; sourceUrl: string; sourceSays: string; says24: boolean; listedPhone?: string }
const city: City = "HYD_GACHIBOWLI";
// Positions come from OpenStreetMap. Where it had none, our desk adds it.
export const HOSPITALS: ListedHospital[] = [
  { name: "AIG Hospitals, Gachibowli", city, address: "Mindspace Road, Gachibowli, Hyderabad 500032", lat: 17.44321, lng: 78.3662, sourceUrl: "https://www.aighospitals.com/contact", sourceSays: "24/7 emergency services, as a search engine shows their contact page", says24: true, listedPhone: "+91 40 4244 4244" },
  { name: "Continental Hospitals", city, address: "Plot 3, Road 2, Financial District, Nanakramguda, Hyderabad 500032", lat: 17.41766, lng: 78.33913, sourceUrl: "https://continentalhospitals.com/contact-us/", sourceSays: "24/7 emergency care", says24: true, listedPhone: "+91 40 6700 0111" },
  { name: "CARE Hospitals, HITEC City", city, address: "Old Mumbai Highway, near Cyberabad Police Commissionerate, Hyderabad 500032", lat: 17.43054, lng: 78.37219, sourceUrl: "https://www.carehospitals.com/hospital-detail/care-hospital-hi-tech-city", sourceSays: "Emergency services available 24/7", says24: true, listedPhone: "+91 40 6810 6529" },
  { name: "Medicover Hospitals, HITEC City", city, address: "HITEC City to Kondapur Main Road, Hyderabad", lat: 17.45521, lng: 78.37756, sourceUrl: "https://www.medicoverhospitals.in/locations/hitec-city/", sourceSays: "Provides 24*7 services", says24: true, listedPhone: "+91 40 6833 4455" },
  { name: "KIMS Hospitals, Gachibowli", city, address: "Survey 40 and 46, Dargah Road, Gachibowli, Hyderabad 500032", sourceUrl: "https://www.kimshospitals.com/gachibowli/services-facilities", sourceSays: "24 x 7 emergency and trauma services", says24: true, listedPhone: "8008108108" },
  { name: "STAR Hospitals, Nanakramguda", city, address: "Survey 74, Financial District, Nanakramguda, Hyderabad 500008", sourceUrl: "https://starhospitals.in/locations/nanakramguda", sourceSays: "24/7 emergency and trauma care", says24: true, listedPhone: "9071 104 108" },
  { name: "Apollo Hospitals, Financial District", city, address: "Financial District, Nanakramguda, Hyderabad 500032", sourceUrl: "https://www.apollohospitals.com/hyderabad/financial-district/emergency-medicine", sourceSays: "24/7 emergency care, as a search engine shows their page", says24: true, listedPhone: "1066" },
  { name: "KIMS Hospitals, Kondapur", city, address: "Gachibowli to Miyapur Highway, Kondapur, Hyderabad", lat: 17.46615, lng: 78.36774, sourceUrl: "https://www.kimshospitals.com/kondapur/speciality/emergency-medicine/", sourceSays: "Has an emergency department. The page does not say whether it is open all night", says24: false, listedPhone: "+91 40 4632 4365" },
  { name: "KIMS Arete Hospital, HITEC City", city, address: "Gachibowli Road, Hyderabad 500032", lat: 17.42767, lng: 78.37491, sourceUrl: "https://www.kimshospitals.com/kims-arete-hitec-city/", sourceSays: "Lists an emergency number. The page does not say whether it is open all night", says24: false, listedPhone: "+91 40 6969 6969" },
];
