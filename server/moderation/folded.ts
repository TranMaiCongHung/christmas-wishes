// Cụm viết không dấu (đã bỏ dấu, đ -> d). Chỉ giữ cụm gần như không trùng với câu chúc bình thường:
// "đồ ngủ", "đời thường", "bạn dám", "phần đông", "lát đó", "mặt đầy", "mẹ may",
// "dành để" (danh de), "cả cuộc đời" (ca cuoc), "nhà cái gì" (nha cai)... đã bị loại.

export const FOLDED_PHRASES = {
  profanity: [
    'dit me',
    'dit con me',
    'dit me may',
    'vai ca lon',
    'khon kiep',
    'khon nan',
    'suc vat',
    'thang ngu',
  ],
  illegal: [
    'ma tuy',
    'can sa',
    'thuoc lac',
    'tai xiu',
    'khung bo',
    'danh bom',
    'giet nguoi',
    'hiep dam',
    'cuong hiep',
    'gai goi',
    'phim sex',
    'tin dung den',
    'chuyen khoan',
    'so tai khoan',
    'cong san',
    'viet tan',
  ],
} as const;
