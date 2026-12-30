// KONOZ — إعدادات تسجيل Google وFirebase والداشبورد (ملف الإعدادات الوحيد).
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
  // إيميلات المدير/المتحكم في الداشبورد — ده المكان الوحيد في الكود.
  // لما يوصل جيميل مستر خالد الباز يضاف هنا، ويتضاف كمان في قائمة
  // المديرين في ملف قواعد Firestore (firestore.rules) قبل النشر،
  // لأن القواعد هي اللي بتمنع فعليًا أي حد تاني.
  adminEmails: ["kareemahd123456789@gmail.com"],
  googleWebClientId: "529015087734-jf3795oiorhlhkal7hpddsshj9dq5k0i.apps.googleusercontent.com",
  firebase: {
    apiKey: "AIzaSyBiUOV6yzznBkgJV8bmjRPelwHmlvueB1o",
    projectId: "konoz-cec26",
    authDomain: "konoz-cec26.firebaseapp.com"
  }
};
if (typeof module !== "undefined" && module.exports) { module.exports = KONOZ_CONFIG; }
