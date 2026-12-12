import java.awt.Graphics2D;

// ============================================================
// [interface] 화면에 그려지는 모든 것 (선수, 공, 골대, 점수판)
//  - 수업 예제 interface Lendable 처럼 "할 수 있는 일"만 약속
//  - 구현 클래스: Player(→Kicker, Keeper), Ball, Goal, Scoreboard
// ============================================================
public interface Drawable {
    void draw(Graphics2D g);
}
