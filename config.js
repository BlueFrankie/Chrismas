// ✏️ SỬA NỘI DUNG Ở ĐÂY — đây là file duy nhất bạn cần chỉnh
const CONFIG = {
  her: "Em yêu",                 // tên/biệt danh của người ấy
  me: "Anh",                     // tên của bạn
  together: "2024-02-14",        // ngày hai người yêu nhau (YYYY-MM-DD), để trống nếu không muốn hiện
  theme: "rose",                 // màu cây: "rose" (hồng) hoặc "emerald" (xanh vàng)
  envelopeHint: "Có một lá thư Giáng sinh dành riêng cho em 💌",

  letter: [
    "Giáng sinh này lại đến, và anh nhận ra điều đẹp nhất của mùa đông không phải là tuyết hay đèn lung linh, mà là được có em ở bên.",
    "Cảm ơn em vì đã kiên nhẫn với anh, vì những lần em cười làm anh quên hết mệt mỏi, vì đã là bình yên của anh mỗi ngày.",
    "Anh không hứa sẽ hoàn hảo, nhưng anh hứa sẽ luôn nắm tay em, qua thật nhiều mùa Noel nữa."
  ],

  // Ảnh kỷ niệm: bỏ ảnh vào thư mục images/ rồi ghi tên file. Chưa có ảnh thì hiện khung emoji.
  memories: [
    { img: "images/1.jpg", caption: "Lần đầu mình đi chơi cùng nhau", emoji: "🌸" },
    { img: "images/2.jpg", caption: "Ngày em cười đẹp nhất", emoji: "☕" },
    { img: "images/3.jpg", caption: "Mùa Noel đầu tiên của mình", emoji: "🎄" },
    { img: "images/4.jpg", caption: "Chuyến đi mình nhớ mãi", emoji: "🌊" },
    { img: "images/5.jpg", caption: "Ngày anh nói yêu em", emoji: "💖" }
  ],

  reasons: [
    "Vì nụ cười của em làm anh vui cả ngày",
    "Vì em luôn lắng nghe anh",
    "Vì ở bên em, anh thấy mình là phiên bản tốt hơn",
    "Vì em chính là món quà lớn nhất của anh"
  ],

  // 🎁 Quà treo trên cây thông (tối đa 8 món). Bấm vào quà nào thì hiện món đó.
  treeTitle: "Cây thông của mình 🎄",
  treeHint: "Bấm vào quà hoặc ảnh trên cây · Bấm vào khoảng trống để ánh sáng toả ra",
  gifts: [
    { icon: "💌", title: "Một lá thư nhỏ",  text: "Anh viết riêng cho em: em là điều tuyệt nhất của năm nay." },
    { icon: "🎟️", title: "Phiếu hẹn hò",    text: "Một buổi tối em chọn, anh lo hết. Dùng bất cứ lúc nào!" },
    { icon: "🍫", title: "Socola",          text: "Ngọt như em vậy. Lần gặp tới anh mang cho em nhé." },
    { icon: "🧣", title: "Cái ôm ấm áp",    text: "Voucher ôm em thật chặt mỗi khi trời lạnh." },
    { icon: "📷", title: "Một buổi chụp ảnh", text: "Mình cùng đi chụp ảnh thật đẹp để lưu lại kỷ niệm." },
    { icon: "💍", title: "Lời hứa",         text: "Anh hứa sẽ luôn ở bên em, năm này và nhiều năm nữa." }
  ],

  finalQuestion: "Năm sau, và nhiều năm sau nữa, mình cùng đón Giáng sinh nhé?",
  yesText: "Em đồng ý 💖",
  noText: "Để em nghĩ đã",
  finalMessage: "Anh yêu em nhiều lắm. Merry Christmas, người của anh! 🎄❤️"
};
