// ============================================================
// [enum] 슛·다이빙 방향
//  - 수업 예제 enum Season("봄") 방식: 생성자 + final private 필드
// ============================================================
public enum Direction {
    LEFT("왼쪽", -1), CENTER("가운데", 0), RIGHT("오른쪽", 1);

    final private String label;   // 화면에 보일 한글 이름
    final private int sign;       // 좌표 계산용 (-1, 0, +1)

    Direction(String label, int sign) {
        this.label = label;
        this.sign = sign;
    }

    public String label() { return label; }
    public int sign() { return sign; }

    // 무작위 방향 (CPU가 사용) - Math.random 활용
    public static Direction random() {
        Direction[] all = values();
        return all[(int) (Math.random() * all.length)];
    }
}
