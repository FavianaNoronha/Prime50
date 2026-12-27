# Maps, hospitals and helper matching

Gachibowli, Hyderabad comes first. The rules are in `src/lib/zones.ts`, and the other launch areas work as before.

## Homes
- A home in Gachibowli needs a pin on the map, within 3 km of the centre. Outside it, the family can leave a pincode and a phone number, and nothing else is kept.
- No member's phone is followed. The phone is asked for its position once, when a member presses SOS on it. That position is wiped when the alert is closed.

## Who is sent
1. Only checked helpers who are free, with a police check that is still valid on the day of the visit.
2. The family's favourite, then their backup, then someone who has visited before.
3. Then the shortest journey. The desk sees the best three and sends one with a press.

## Hospitals in an SOS
- 108 and 112 always come first.
- The list in `src/lib/hospital-list.ts` comes from each hospital's own pages. **No number on it has been rung.** The desk rings each one from Admin, Areas. Only then does its number appear in an SOS, and only for 90 days.
- STAR Nanakramguda, KIMS Gachibowli and Apollo Financial District have no map position yet, so an SOS leaves them out until the desk adds one.
- Nobody but the hospital can say whether it has an ICU or a cath lab free. The app shows only what they told the desk.

## Travel times
Without a Google key the times are rough, and the screen says so. With one, Google's times in traffic are used for visits in the next two hours and for an SOS. `.env.example` says how to limit the keys and the daily cost.

## Growing
Admin, Areas shows paying families against 25 and helpers' time in use against 65%. Open the next area when both are reached.
