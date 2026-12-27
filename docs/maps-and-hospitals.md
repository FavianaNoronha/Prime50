# Maps, hospitals and helper matching

The rules are in `src/lib/zones.ts`. Three pods open one after another. To open one, set its `open` to `true`.

| Wave | Pod | Homes within 3 km of | State |
|---|---|---|---|
| 1 | Hyderabad IT corridor | Gachibowli, Kondapur, HITEC City, Madhapur | Open |
| 2 | Mangalore core | Hampankatta | Waiting list |
| 3 | North Goa | Mapusa, Calangute, Anjuna | Waiting list |

Members who already joined keep their visits wherever they live. Helpers can apply everywhere.

## Homes
- A new home in an open pod needs a pin on the map. Outside the circles, or where a pod is not open yet, the family can leave a pincode and a phone number, and nothing else is kept.
- No member's phone is followed. The phone is asked for its position once, when a member presses SOS on it. That position is wiped when the alert is closed.

## Who is sent
1. Only checked helpers who are free, with a police check that is still valid on the day of the visit.
2. The family's favourite, then their backup, then someone who has visited before.
3. Then the shortest journey. The desk sees the best three and sends one with a press.

Half an hour before a Hyderabad visit, the family gets the helper's name and number to approve in MyGate, NoBrokerHood or at the gate. Nothing is connected to those apps.

## Hospitals in an SOS
- 108 and 112 always come first.
- The list in `src/lib/hospital-list.ts` comes from each hospital's own pages. **No number on it has been rung.** The desk rings each one from Admin, Areas. Only then does its number appear in an SOS, and only for 90 days.
- The family's own hospital is shown above the nearest ones, with a 15 minute guide for the desk. The app never picks a hospital. How to approach hospitals is in [Doctors, hospitals and rides](business/8-doctors-hospitals-rides.md).
- STAR Nanakramguda, KIMS Gachibowli and Apollo Financial District have no map position yet, so an SOS leaves them out until the desk adds one.
- Nobody but the hospital can say whether it has an ICU or a cath lab free. The app shows only what they told the desk.

### Goa and Mangalore, before they open
An official page confirmed round-the-clock emergency care for North Goa District Hospital, Manipal Hospital Goa and KMC Hospital, Ambedkar Circle. They are on the list, without a map position.

The desk still has to check these names from the plan, because no official page was found that confirms it: Vision Multispeciality, Galaxy and Vrundavan (Mapusa), Goa Medical College (Bambolim), Father Muller, Unity, Yenepoya Specialty, Wenlock, A.J. and Indiana (Mangalore), and Apollo Jubilee Hills (Hyderabad).

## Travel times
Without a Google key the times are rough, and the screen says so. With one, Google's times in traffic are used for visits in the next two hours and for an SOS. `.env.example` says how to limit the keys and the daily cost.

## Growing
Admin, Areas shows paying families against 25 and helpers' time in use against 65%, and who is waiting for each pod.

## Where the maps are
- Family: **Map** in the menu, the home page and each running visit show the home, and the helper while they share.
- Helper: the visit page shows the home, and has **Share my location**. It asks the phone for permission first.
- Desk: **Dispatch** shows homes and helpers of running visits. **Alerts** shows hospitals and helpers near an SOS.

The map is OpenStreetMap until `NEXT_PUBLIC_GOOGLE_MAPS_KEY` is set and the site is built again. OpenStreetMap's free map server is meant for light use and gives no promise of service, so change to Google or a paid map before real families depend on it.
