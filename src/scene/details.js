import {details as room} from './details-room.js'
import {details as casework} from './details-casework.js'
import {details as office} from './details-office.js'
import {details as instruments} from './details-instruments.js'
import {details as optics} from './details-optics.js'
import {details as arm} from './details-arm.js'

// Collect before spatial batching and before contact maps are assigned. A
// detached object can then share its original surfaces without the shadows
// of the room around it. Nothing is reparented or added to the room.
export function collectDetails(exhibits){
  return [room,casework,office,instruments,optics,arm].flatMap(get=>get(exhibits))
}
