// 기기 간 동기화 설정 (Firebase). 비워 두면 이 기기에만 저장됩니다.
// 아래 값은 비밀이 아닙니다. 데이터는 암호화되어 올라가고, 접근은 firebase-rules.json 규칙이 막습니다.
export const CONFIG = {
  apiKey: 'AIzaSyCxkBYiggtUYZASRZWQaP0jD0DHH1H1BgY',
  databaseURL: 'https://sarangbang-5b7dc-default-rtdb.asia-southeast1.firebasedatabase.app',
  // 이 앱 전용 내부 아이디입니다. 메일을 받을 수 없는 예약 주소이며 firebase-rules.json 의 값과 같아야 합니다.
  account: 'sarangbang-leader@example.com',
};
