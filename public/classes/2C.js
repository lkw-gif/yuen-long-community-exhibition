export default [
  {
    id: "2c-1",
    group: 1,
    title: "地爆天星",
    titleEn: "地爆天星",
    summary: "白色塔樓架喺平台上，沿住樓旁彎道可以望到後方嘅綠地。",
    summaryEn: "White towers rise above a raised deck. The bend in the road opens a view of the green space behind them.",
    alt: "地爆天星模型。白色塔樓架喺平台上，沿住樓旁彎道可以望到後方嘅綠地。",
    altEn: "地爆天星 model. White towers rise above a raised deck. The bend in the road opens a view of the green space behind them.",
    accent: "#397da6",
    photoCount: 2,
    buildings: [["平台塔樓", 22, 61, 30, 40, 37, "#f1ede2", "deck"], ["方樓", 54, 66, 15, 23, 13, "#f1ede2", "glass"], ["粉紅樓", 12, 16, 9, 13, 15, "#ecadc2", "glass"], ["小樓", 87, 18, 7, 12, 8, "#f1ede2", "glass"]],
    plots: [[22, 62, 33, 44, "#55acd3"], [12, 17, 12, 19, "#e98bad"]],
    plotUses: ["residential", "mall"],
    parks: [[[22, 6], [80, 6], [80, 30], [22, 30]], [[64, 31], [80, 31], [80, 48], [64, 48]]],
    roads: [[6, [[42, 32], [42, 90], [67, 90], [82, 55]]], [6, [[42, 32], [60, 32]]]],
    start: [42, 86, 0],
    crossings: [[52, 90, "x"]]
  },
  {
    id: "2c-3",
    group: 3,
    title: "2c group3",
    titleEn: "2c group3",
    summary: "斜向天橋跨過主街，連起藍色高樓同對面嘅雙塔。",
    summaryEn: "A diagonal footbridge spans the main road between a blue high-rise and the twin towers opposite.",
    alt: "2c group3模型。斜向天橋跨過主街，連起藍色高樓同對面嘅雙塔。",
    altEn: "2c group3 model. A diagonal footbridge spans the main road between a blue high-rise and the twin towers opposite.",
    accent: "#157ab6",
    photoCount: 2,
    buildings: [["連體塔", 39, 79, 14, 18, 25, "#157ab6", "gate"], ["西塔", 22, 29, 9, 18, 29, "#157ab6", "slender"], ["東塔", 79, 25, 14, 23, 32, "#157ab6", "steps"]],
    plots: [[10, 26, 12, 41, "#efcf43"], [29, 25, 25, 40, "#e98bad"], [24, 31, 15, 26, "#55acd3"], [61, 25, 14, 39, "#72aa55"], [78, 25, 19, 39, "#55acd3"], [17, 77, 26, 31, "#e98bad"], [39, 79, 17, 27, "#55acd3"], [66, 74, 16, 18, "#ea873b"]],
    plotUses: ["school", "mall", "residential", "green", "residential", "mall", "residential", "other"],
    parks: [[[47, 63], [53, 63], [53, 90], [47, 90]], [[76, 62], [85, 62], [85, 92], [76, 92]]],
    roads: [[6, [[4, 54], [87, 54]]], [6, [[44, 5], [44, 54]]], [6, [[56, 54], [56, 95]]]],
    start: [56, 90, 0],
    crossings: [[65, 54, "x"]],
    bridges: [[30, 54, -0.82, 22]]
  }
];

export const pending = [
  { group: 2, title: '地球的某一個街' },
  { group: 4, title: '綠化區' },
];
