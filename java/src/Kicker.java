import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;

// ============================================================
// [extends] Player 를 상속한 키커 (여전히 abstract)
//  - decide() 는 아직 구현하지 않음 → HumanKicker / CpuKicker 가 완성
//  - draw() 는 여기서 구현 (키커 모양은 사람/CPU 공통)
// ============================================================
public abstract class Kicker extends Player {
    protected double power = 0.7;   // 슛 세기 0.0 ~ 1.0
    protected double kickAnim = 0;  // 차는 동작 진행도 0 ~ 1

    Kicker(String name, int side) {
        super(name, side);          // [super] 부모(Player) 생성자 호출
    }

    public double getPower() { return power; }

    void setPower(double power) {
        this.power = Math.max(0.0, Math.min(1.0, power));
    }

    // 세기를 정하는 방법 - 기본값, CpuKicker 가 오버라이딩함
    double decidePower() { return power; }

    void resetPose() { kickAnim = 0; }

    void animate(double dt) { kickAnim = Math.min(1, kickAnim + dt * 4); }

    // [implements Drawable] 인터페이스 메소드 구현
    @Override
    public void draw(Graphics2D g) {
        double x = 480 - 40 + kickAnim * 34;   // 공 쪽으로 달려들기
        double foot = 520;
        g.setStroke(new BasicStroke(9, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        g.setColor(new Color(30, 30, 40));     // 바지·다리
        g.drawLine((int) x - 8, (int) foot - 48, (int) x - 12, (int) foot);
        double kickLeg = -20 + kickAnim * 60;  // 차는 다리 각도
        g.drawLine((int) x + 8, (int) foot - 48, (int) (x + 8 + kickLeg * 0.6), (int) (foot - 4 - kickAnim * 18));
        g.setColor(kitColor);                  // 유니폼 몸통 (뒷모습)
        g.fillRoundRect((int) x - 20, (int) foot - 112, 40, 66, 14, 14);
        g.setColor(Color.WHITE);
        g.drawString(String.valueOf(getSide() == 1 ? 7 : 10), (int) x - 6, (int) foot - 74);
        g.setColor(new Color(240, 200, 160));  // 팔
        g.drawLine((int) x - 20, (int) foot - 104, (int) x - 34, (int) foot - 66);
        g.drawLine((int) x + 20, (int) foot - 104, (int) x + 34, (int) foot - 70);
        g.setColor(new Color(50, 35, 25));     // 머리 (뒤통수)
        g.fillOval((int) x - 13, (int) foot - 140, 26, 28);
    }
}
