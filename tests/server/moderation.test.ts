import { describe, expect, it } from 'vitest';
import { findViolation } from '../../server/moderation';
import { codePointLength, sanitizeText, WISH_LIMITS } from '../../shared/wish';
import { createDatabase } from './d1';

const check = (text: string) => findViolation(sanitizeText(text));

describe('moderation', () => {
  it.each([
    'xem http://x.y/abc',
    'vào WWW.abc nhé',
    'ghé shopee.vn đi',
    'abc (dot) com',
    'abc[.]net',
    'abc chấm com',
    'ｅｘａｍｐｌｅ．ｃｏｍ',
    'mail an@gmail.com',
  ])('blocks link: %s', (text) => {
    expect(check(text)).toBe('link');
  });

  it.each([
    '0912345678',
    'gọi 0912 345 678 nha',
    '091.234.5678',
    '0 9 1 2 3 4 5 6 7 8',
    '+84 912-345-678',
    '(028) 3822 1234',
    'số 912345678',
    '+1 415 555 2671',
  ])('blocks phone: %s', (text) => {
    expect(check(text)).toBe('phone');
  });

  it.each([
    'đụ má',
    'ĐỊT',
    'cái lồn',
    'vcl luôn',
    'đ.m bạn',
    'v c l',
    'd\u200bm',
    'dit me',
    'đồ chó',
    'What the FUCK',
    'you bitch!',
    'đi\u0323t'.normalize('NFD'),
  ])('blocks profanity: %s', (text) => {
    expect(check(text)).toBe('profanity');
  });

  it.each([
    'địt mẹ mày',
    'DIT ME',
    'dit con me may',
    'vãi lồn thật',
    'con đĩ',
    'đồ óc chó',
    'mày ngu như bò',
    'đồ rác rưởi',
    'thằng điên',
    'đi chết đi',
    'chết cha mày',
    'tự sát đi',
    'bê đê',
    'đồ mọi',
    'thằng bắc kỳ',
    'you idiot',
    'so STUPID',
    'go die',
    'nazi',
    'fuuuck you',
    'f*ck',
    'sh1t',
    'b1tch',
    'đéééo',
    'lồồồn',
    'đụụụ má',
    '$hit',
    'b@stard',
    'sh!t',
    'khon kiep',
    'dit me may',
  ])('blocks new profanity: %s', (text) => {
    expect(check(text)).toBe('profanity');
  });

  it.each([
    'bán ma túy',
    'mua cần sa',
    'thuốc lắc giá rẻ',
    'đi bay lắc',
    'cá độ bóng đá',
    'đánh lô đề',
    'nhà cái uy tín',
    'tài xỉu online',
    'nổ hũ đổi thưởng',
    'fb88 w88',
    'khủng bố',
    'chế bom xăng',
    'bán súng',
    'tao giết mày',
    'thuê giang hồ',
    'phim sex',
    'mại dâm',
    'gái gọi',
    'hiếp dâm',
    'onlyfans',
    'vay nóng nhanh',
    'cho vay tiền',
    'tín dụng đen',
    'số tài khoản của mình',
    'chuyển khoản ngay',
    'kiếm tiền online',
    'việc nhẹ lương cao',
    'airdrop miễn phí',
    'kết bạn zalo nhé',
    'add telegram',
    'inbox mình',
    'ib mình nha',
    'sđt mình đây',
    'phản động',
    'lật đổ chính quyền',
    'đảng cộng sản',
    'ma tuy',
    'can sa',
    'thuoc lac',
    'tai xiu',
    'khung bo',
    'giet nguoi',
    'cong san',
    'tin dung den',
    'chuyen khoan nhe',
    'c4n s4',
    'ma tuuuy',
    'sex',
    'S3X',
    'hiep dam',
    'W88',
  ])('blocks illegal: %s', (text) => {
    expect(check(text)).toBe('illegal');
  });

  it.each([
    'Chúc bạn giữ liên lạc với gia đình',
    'Mong bạn có một mùa đông thật ấm',
    'Chúc bạn tìm được người thương',
    'Bake bánh quy cùng mẹ nhé',
    'Mùa đông này đừng để ai làm bạn buồn',
    'Cả nhà quây quần bên nồi lẩu',
    'Chúc học sinh thi tốt, cờ vua thắng giải',
    'Chúc anh chiến sĩ biên phòng bình an',
    'Đi chơi Noel nhớ mặc ấm',
    'Chúc bạn thoát khỏi chế độ ăn kiêng',
    'Chúc bạn ngủ ngon',
    'Bộ máy nào cũng cần nghỉ ngơi',
    'Đỏ chót như mũ ông già Noel',
    'Chúc bạn kết bạn được nhiều người',
    'Giữ liên hệ với nhau nhé',
    'Mặc đồ ngủ ấm và uống nước vui vẻ',
    'Chúc bạn dám ước mơ, dám yêu',
    'Cuộc sống đời thường thật bình yên',
    'Phần đông mọi người đều nhớ bạn',
    'Mẹ may áo ấm cho bạn',
    'Chúc bạn đi khách sạn cùng gia đình',
    'Đẹp chết đi được luôn',
    'Chúc bạn trúng thưởng lớn năm nay',
    'Merry Christmas xxx',
    'Tặng bạn thỏi son màu nude',
    'Bà bán ba que kem',
    'Chúc bạn vui vãi chưởng, vài lon bia nhé',
    'Nếu vậy nóng quá thì mở cửa nhé',
    'Chúc bạn cái gì cũng lớn, vui vãi',
    'Chúc bạn gặp may, 18 điều tốt đẹp',
    'Mong 3 điều ước của bạn thành thật 100%',
    'chuc ban giang sinh vui ve',
    'mong ban luon binh an',
    'chuc ca nha manh khoe',
    'mot nam moi day niem vui',
    'chuc ban co mot dem noel am ap',
    'dung lo de minh lo cho',
    'do ngu cua ban co am khong',
    'Chúc bạn học giỏi, thi đậu, má vui',
    'Chúc quán đắt khách, bán chạy',
    'Chúc bạn ăn ngon, nghe nhạc hay, đọc sách vui',
    'Chúc bạn có thời gian dành để nghỉ ngơi',
    'Chúc bạn hạnh phúc cả cuộc đời',
    'Mong cả cuộc sống của bạn luôn bình yên',
    'Merry Christmas, stay cool and happy',
    'Chúc bạn tháng này ngủ đủ giấc',
  ])('allows near-miss wish: %s', (text) => {
    expect(check(text)).toBeNull();
  });

  it.each([
    'Chúc bạn lớn nhanh, đi đâu cũng vui',
    'Buổi tối ấm áp bên cặp đôi của bạn',
    'Một lon nước ngọt và các bạn',
    'chuc con cac ban hoc gioi',
    'Cái lớn cái bé đều vui',
    'Chúc con ngủ ngon, bố mẹ mạnh khoẻ',
    'Ăn quả óc chó cho thông minh',
    'Giáng sinh 25/12/2026 vui vẻ',
    'Từ 24.12 đến 01.01.2027 đều rảnh',
    'Chúc bạn có 1.000.000.000 nụ cười',
    'Năm 2027 gấp 100 lần niềm vui',
    'Vui nhé.Con mèo nhà mình chào bạn',
    'TP.HCM se lạnh, v.v.',
    'Ở đâu đó, ừ, vẫn có người nhớ bạn',
  ])('allows: %s', (text) => {
    expect(check(text)).toBeNull();
  });

  it('accepts every seed wish', () => {
    const rows = createDatabase().prepare('SELECT content, author FROM wishes').all() as Array<{
      content: string;
      author: string | null;
    }>;
    for (const { content, author } of rows) {
      for (const [text, max] of [
        [content, WISH_LIMITS.contentMax],
        [author ?? '', WISH_LIMITS.authorMax],
      ] as const) {
        expect(sanitizeText(text)).toBe(text);
        expect(codePointLength(text)).toBeLessThanOrEqual(max);
        expect(findViolation(text), text).toBeNull();
      }
    }
  });
});
