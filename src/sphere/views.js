// Eyes match the level equirectangular cameras in the packed scene. Bearings
// are measured in radians clockwise from -Z, with positive vertical elevation.
export const views=[
  ['arrival','Across the island',[1.081,1.62,.997],[-.079,1.17,-.953],
    'The island leaves an aisle on each side. The view past the moving parts keeps the windows, shelves and wall benches in sight.',
    'arm reader rack balance water glass microscope scope sink centrifuge incubator fridge partition'],
  ['island','Optical bench',[-.49,1.52,1.018],[-.08,1.193,-.194],
    'The gripper holds the blue carrier above the open reader. The reader, teaching display and glass are separate objects. The replay uses historical measurements.',
    'arm reader rack balance water glass carousel terminal sink fridge microscope'],
  ['glass','Glassware',[-1.52,1.376,1.385],[-2.40,1.066,1.393],
    'Look at the markings, spouts and necks. Containers can look alike even when they have different purposes.',
    'glass cylinder carousel balance stool water reader island partition terminal'],
  ['rack','Tubes and storage',[-1.225,1.30,-1.827],[-.43,1.144,-1.942],
    'The blue rack keeps individual tubes in known positions. The shelf above gives the bottles their own space.',
    'tubes bottles water stool balance arm glass'],
  ['aisle','Window aisle',[-1.28,1.64,-2.61],[.06,1.224,1.27],
    'From the windows you can see both work surfaces and the space left for movement. Look down to see the clearance around the stools.',
    'tubes bottles water stool balance arm glass microscope terminal'],
  ['bench','Microscopy', [1.44,1.43,-1.59],[2.44,1.23,-1.803],
    'Follow the microscope’s camera cable to the display. The screen shows published views of sandstone. The images belong to an archived pair.',
    'microscope scope screen centrifuge sink arm bottles rack'],
  ['cold','Storage alcove',[1.36,1.52,1.43],[1.062,1.10,3.588],
    'The clear door lets you see shelves in the refrigerator. The neighboring cabinet is an incubator. Both are exterior studies.',
    'fridge incubator sink terminal partition reader arm rack centrifuge'],
  ['desk','Review desk',[-1.405,1.55,4.02],[-2.49,.92,3.70],
    'A reviewer can look through the partition at the work area. The campus plan shows this side room. The desk and its function are our interpretation.',
    'desk chair ppe partition']
].map(([key,title,eye,aim,note,list],i)=>{
  const [x,y,z]=aim.map((v,k)=>v-eye[k])
  return {key,title,eye,aim,note,spots:list.split(' '),i,heading:Math.atan2(x,-z),pitch:Math.atan2(y,Math.hypot(x,z))}
})
// Label positions in the room. Distinct from camera targets, some of which
// fall in empty space to keep several items inside the same composition.
export const landmarks={
  glass:[-2.403,.97,1.252],cylinder:[-2.33,1.064,1.50],
  carousel:[-2.4,1.123,1.883],balance:[-2.46,1.055,.36],
  stool:[-1.837,.62,.25],water:[-2.47,1.057,-.907],
  tubes:[-.489,1.005,-1.864],bottles:[-.109,1.51,-2.044],
  arm:[-.064,1.589,-.408],rack:[.361,1.04,-.203],
  reader:[-.469,1.09765,-.19706],island:[-.620,.90,.245],
  microscope:[2.355,1.475,-2.10],screen:[2.6007,1.196,-1.311],
  scope:[1.62,1.117,-3.628],centrifuge:[2.485,1.07,-.08],
  sink:[2.466,.872,1.9345],fridge:[1.48,1.182,3.69],
  incubator:[.545,1.185,3.58],terminal:[-.404,1.5,2.0675],
  partition:[-.849,1.71,2.223],desk:[-2.73299,1.05323,3.8045],
  chair:[-1.94783,.66342,3.9046],ppe:[-.13,1.35,3.70]
}
