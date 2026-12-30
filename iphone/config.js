// KONOZ — إعدادات تسجيل Google وFirebase (ملف الإعدادات الوحيد).
//
// إعداد Firebase اكتمل فعليًا في 2026-12-30: مشروع konoz-cec26،
// Authentication بمزوّد Google مفعّل، Firestore بقواعد students/{uid}
// للمالك، نطاق kareemahmed22.github.io مصرح، وتطبيق أندرويد
// eg.konoz.elbaz ببصمة SHA-1 مسجلة. تسجيل Google هو المسار الأساسي
// على الأندرويد (Credential Manager + Firebase Auth REST) وعلى الآيفون
// PWA (Firebase Auth للويب)، وملف الطالب يتحفظ في Firestore
// students/{uid}. التسجيل المحلي التجريبي احتياطي موسوم بس لو Google
// فشل أو غير متاح. القيم دي إعدادات ويب عامة بطبيعتها، مش أسرار.
var KONOZ_CONFIG = {
  // إيميل المدير/المتحكم (مستر خالد الباز وحده) — للداشبورد اللي هتتعمل
  // بعدين، مش في النسخة دي. يفضل فاضي لحد ما إيميل المستر يوصل،
  // ومفيش أي صلاحية إدارة شغالة في التطبيق دلوقتي.
  adminEmail: "",
  googleWebClientId: "529015087734-jf3795oiorhlhkal7hpddsshj9dq5k0i.apps.googleusercontent.com",
  firebase: {
    apiKey: "AIzaSyBiUOV6yzznBkgJV8bmjRPelwHmlvueB1o",
    projectId: "konoz-cec26",
    authDomain: "konoz-cec26.firebaseapp.com"
  }
};
if (typeof module !== "undefined" && module.exports) { module.exports = KONOZ_CONFIG; }
