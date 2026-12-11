export const isEnglish = document.documentElement.lang.startsWith('en');
export const local = (zh, en) => isEnglish ? en : zh;
