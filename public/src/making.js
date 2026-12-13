import { local } from './language.js';

export const chapters = [
  local('構思與量度', 'Sketch and measure'),
  local('建模與打印', 'Model and print'),
  local('地塊與道路', 'Plots and streets'),
  local('組裝與調整', 'Assemble and refine'),
];
const captions = [
  ['攤開底圖，一起研究街區範圍。','The group compares base maps of the neighbourhood.'],
  ['一邊量度圖上距離，一邊比對建築模型。','Students check distances on the plan against model buildings.'],
  ['沿直尺畫出定位線。','A student marks out the plan with a ruler.'],
  ['在電腦上調整建築平面。','Adjusting building footprints on screen.'],
  ['在 Tinkercad 檢視立體造型。','Inspecting a design in Tinkercad.'],
  ['拿起打印好的塔樓，比對地塊大小。','Checking a printed tower against its plot.'],
  ['分工剪裁色紙，標示土地用途。','Cutting coloured paper to represent land uses.'],
  ['沿地塊邊界畫出街道。','Drawing streets along the edges of the plots.'],
  ['細畫路口和行車方向。','Adding lane markings and arrows at a junction.'],
  ['比對粉紅大樓的位置和圖上尺寸。','Checking the pink tower’s position and dimensions.'],
  ['從不同角度檢視樓宇間距。','Checking the space between buildings from different angles.'],
  ['一起補畫綠地旁的道路。','Finishing the streets beside the green space.'],
  ['先在底圖上用鉛筆勾畫建築輪廓。','Pencil outlines mark the footprints of buildings.'],
  ['按土地用途貼上不同顏色的地塊。','Coloured plots show the intended land uses.'],
  ['多幢白色建築在同一塊打印平台上成形。','Several white buildings take shape on one print bed.'],
  ['2D 第 4 組的藍色雙塔，展示打印出來的窗格與樓層。','Class 2D Group 4’s blue twin towers show the printed windows and storeys.'],
  ['用道路連接不同用途的地塊。','Roads connect plots with different uses.'],
  ['在路網之間加入綠地。','Green spaces fit between the streets.'],
  ['把打印好的建築分組，準備放到底圖上。','Printed buildings are grouped before placement on the map.'],
  ['樓宇、綠帶與街道組成完整的社區模型。','Buildings, green spaces and streets form the finished neighbourhood.'],
  ['三位同學對照平板和圖紙，一起量度。','Three students compare their drawing with a tablet as they measure.'],
  ['小組圍坐討論，準備圖紙和物料。','The group discusses the plan and prepares materials.'],
  ['把樓宇放在草圖上，商量擺位。','Testing possible building locations on a sketch.'],
  ['展示螢幕上的立體建築設計。','Showing a digital building model on screen.'],
  ['組員展示打印好的模型，同伴繼續量度。','Two students show their prints while a teammate measures.'],
  ['用打印好的粉紅塔樓比對底圖。','Checking a printed pink tower against the map.'],
  ['在藍色地塊上量度和畫線。','Marking dimensions on blue card.'],
  ['分工剪裁橙色和藍色地塊。','Cutting orange and blue plots to size.'],
  ['試放色紙，看看不同地塊如何分布。','Trying out the arrangement of coloured plots.'],
  ['沿着道路鋪設綠化帶。','Laying green strips beside the roads.'],
  ['組員一起調整白色建築的位置。','Teammates adjust a white building together.'],
  ['鋪好草地後，準備安放其餘建築。','Preparing the remaining buildings after laying the grass.'],
];
// File numbers stay stable when the display order changes.
const students = [[1,21,22,2,23,3],[4,5,24,6,25,26],[7,27,28,8,29,9],[10,11,30,31,32,12]];
const models = [[13,14],[15,16],[17,18],[19,20]];
export const studentCount = students.flat().length;
export const records = [...students, ...models].flatMap((files, i) => files.map(file => ({
  src: new URL(file === 16 ? '../photos/2d-4-model-6.webp' : '../making/' + file + '.webp', import.meta.url).href,
  caption: local(...captions[file-1]),
  chapter: i % chapters.length,
})));
