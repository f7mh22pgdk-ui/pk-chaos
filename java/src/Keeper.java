import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.geom.AffineTransform;

// ============================================================
// [extends] Player 를 상속한 골키퍼 (여전히 abstract)
//  - draw() 를 키커와 "다르게" 구현 → 같은 draw() 호출이 다른 모양을 그림
// ============================================================
public abstract class Keeper extends Player {
    protected double dive = 0;      // 다이빙 진행도 0 ~ 1

    Keeper(String name, int side) {
        super(name, side, new Color(250, 204, 21));   // 키퍼는 노란 유니폼
    }

    void resetPose() { dive = 0; }

    void animate(double dt) { dive = Math.min(1, dive + dt * 3.2); }

    // 현재 손 위치 (공과 충돌 판정에 사용)
    double handX() {
        int s = choice == null ? 0 : choice.sign();
        return 480 + s * dive * 150;
    }

    @Override
    public void draw(Graphics2D g) {
        int s = choice == null ? 0 : choice.sign();
        double cx = 480 + s * dive * 120;
        double foot = 330 - (s == 0 ? dive * 30 : dive * 40);   // 가운데면 점프
        AffineTransform old = g.getTransform();
        g.rotate(s * dive * Math.toRadians(70), cx, foot - 40); // 옆으로 몸 날리기
        g.setStroke(new BasicStroke(7, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        g.setColor(new Color(30, 30, 40));
        g.drawLine((int) cx - 6, (int) foot - 34, (int) cx - 14, (int) foot);
        g.drawLine((int) cx + 6, (int) foot - 34, (int) cx + 14, (int) foot);
        g.setColor(kitColor);
        g.fillRoundRect((int) cx - 15, (int) foot - 84, 30, 52, 10, 10);
        g.setColor(kitColor.darker());                           // 팔 (장갑 쪽으로 뻗음)
        double spread = 26 + dive * 14;
        g.drawLine((int) cx - 15, (int) foot - 78, (int) (cx - spread), (int) (foot - 100 - dive * 10));
        g.drawLine((int) cx + 15, (int) foot - 78, (int) (cx + spread), (int) (foot - 100 - dive * 10));
        g.setColor(Color.WHITE);                                 // 장갑
        g.fillOval((int) (cx - spread) - 6, (int) (foot - 106 - dive * 10), 12, 12);
        g.fillOval((int) (cx + spread) - 6, (int) (foot - 106 - dive * 10), 12, 12);
        g.setColor(new Color(240, 200, 160));                    // 얼굴
        g.fillOval((int) cx - 11, (int) foot - 108, 22, 24);
        g.setTransform(old);
    }
}
