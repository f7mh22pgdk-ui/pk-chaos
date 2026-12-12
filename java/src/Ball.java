import java.awt.Color;
import java.awt.Graphics2D;

// ============================================================
// [final class] 공 - 더 이상 상속할 수 없는 클래스
//  - 공은 한 종류뿐이라 하위 클래스가 필요 없음을 final 로 표시
//  - 물리: 중력(포물선) + 공기저항(점점 느려짐)
// ============================================================
public final class Ball implements Drawable {
    static final double GRAVITY = 900;     // [static final] 상수: 중력 (픽셀/초²)
    static final double DRAG = 2.2;        // 공기저항 계수
    static final double SPOT_X = 480, SPOT_Y = 470;   // 페널티 마크
    static final double GOAL_Y = 330;                 // 골라인 (화면 y)

    private double t, flightTime;          // 경과 시간, 골라인까지 걸리는 시간
    private double targetX, targetH;       // 골라인에서의 x, 높이
    private double sx, sy, h, scale = 1;   // 현재 화면 위치, 높이, 크기
    private double vx, vy;                 // 골라인 이후 튕겨 나가는 속도
    private boolean flying, arrived;
    private Direction direction;
    private double power;

    // [method overloading] 세기를 안 주면 보통 세기(0.7)로 찬다
    void shoot(Direction d) {
        shoot(d, 0.7);
    }

    void shoot(Direction d, double power) {
        this.direction = d;
        this.power = power;
        double spread = d == Direction.CENTER ? (Math.random() - 0.5) * 60
                                              : d.sign() * (105 + Math.random() * 72);
        targetX = SPOT_X + spread;
        targetH = power > 0.93 ? 175 : 20 + power * 110 + Math.random() * 20;   // 너무 세면 크로스바 위로
        flightTime = 0.62 - power * 0.28;  // 셀수록 빨리 도착
        t = 0;
        flying = true;
        arrived = false;
        place(0);
    }

    // 진행도 s(0~1)에 맞춰 화면 위치 계산 - 공기저항으로 앞부분이 더 빠름
    private void place(double time) {
        double k = DRAG;
        double s = (1 - Math.exp(-k * time)) / (1 - Math.exp(-k * flightTime));
        s = Math.min(1, s);
        double tt = Math.min(time, flightTime);
        double vh0 = (targetH + GRAVITY * flightTime * flightTime / 2) / flightTime;
        h = vh0 * tt - GRAVITY * tt * tt / 2;            // 포물선 높이
        sx = SPOT_X + (targetX - SPOT_X) * s;
        sy = SPOT_Y + (GOAL_Y - SPOT_Y) * s;
        scale = 1 - 0.45 * s;                            // 멀어질수록 작게
    }

    void update(double dt) {
        if (!flying) return;
        t += dt;
        if (!arrived) {
            place(t);
            if (t >= flightTime) arrived = true;
        } else {                                         // 골라인 이후: 결과에 따라 튕겨 나감
            sx += vx * dt;
            h += vy * dt;
            vy -= GRAVITY * dt;
            if (h < 0) { h = 0; vy = -vy * 0.4; vx *= 0.7; }
        }
    }

    // 판정 결과에 맞춰 골라인 이후 움직임 설정
    void afterLine(Result r) {
        switch (r) {
            case SAVE: vx = -direction.sign() * 120 + (Math.random() - 0.5) * 80; vy = 160; break;
            case POST: vx = direction.sign() * 220; vy = 120; break;
            case GOAL: vx = direction.sign() * 30; vy = -40; break;
            default:   vx = direction.sign() * 60; vy = 200; break;   // MISS
        }
    }

    boolean hasArrived() { return arrived; }
    double getTargetX() { return targetX; }
    double getTargetH() { return targetH; }
    double getPower() { return power; }
    Direction getDirection() { return direction; }

    void reset() {
        flying = false;
        arrived = false;
        sx = SPOT_X; sy = SPOT_Y; h = 0; scale = 1;
    }

    @Override
    public void draw(Graphics2D g) {
        double r = 11 * scale;
        g.setColor(new Color(0, 0, 0, 90));               // 그림자
        g.fillOval((int) (sx - r), (int) (sy - r * 0.4), (int) (r * 2), (int) (r * 0.8));
        double y = sy - h * scale;
        g.setColor(Color.WHITE);
        g.fillOval((int) (sx - r), (int) (y - r), (int) (r * 2), (int) (r * 2));
        g.setColor(new Color(40, 40, 40));
        g.fillOval((int) (sx - r * 0.35), (int) (y - r * 0.35), (int) (r * 0.7), (int) (r * 0.7));
    }
}
