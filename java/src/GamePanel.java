import java.awt.AlphaComposite;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Dimension;
import java.awt.Font;
import java.awt.GradientPaint;
import java.awt.Graphics;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.event.ActionEvent;
import java.awt.event.ActionListener;
import java.awt.event.KeyEvent;
import java.awt.event.KeyListener;
import javax.swing.JPanel;
import javax.swing.Timer;

// ============================================================
// [extends JPanel, implements KeyListener, ActionListener]
//  - Java2D Swing 화면 + 게임 루프
//  - 클래스 하나가 여러 인터페이스를 동시에 구현할 수 있음
// ============================================================
public class GamePanel extends JPanel implements KeyListener, ActionListener {
    static final int W = 960, H = 540;
    static final double AIM_TIME = 3.0;     // 방향을 고를 시간 (초)

    // [inner enum] 게임 진행 단계
    enum Phase { TITLE, AIM, FLIGHT, RESULT, OVER }

    private Phase phase = Phase.TITLE;
    private PenaltyGame game;
    private final Ball ball = new Ball();
    private final Goal goal = new Goal();
    private final Timer timer = new Timer(16, this);   // 약 60fps
    private long lastNano;
    private double phaseTime, gauge, fade, clock;
    private Result lastResult;
    private boolean onePlayer;

    GamePanel() {
        setPreferredSize(new Dimension(W, H));
        setFocusable(true);
        addKeyListener(this);
        ball.reset();
    }

    void start() {
        lastNano = System.nanoTime();
        timer.start();
    }

    void startMatch(boolean onePlayer) {
        this.onePlayer = onePlayer;
        game = new PenaltyGame(onePlayer);
        newTurn();
    }

    private void newTurn() {
        game.resetTurn();
        ball.reset();
        lastResult = null;
        setPhase(Phase.AIM);
    }

    private void setPhase(Phase p) {
        phase = p;
        phaseTime = 0;
        fade = (p == Phase.AIM || p == Phase.OVER) ? 0.5 : fade;   // 전환할 때 살짝 어둡게
    }

    // ---------------- 게임 루프 (Timer 가 16ms 마다 호출) ----------------
    @Override
    public void actionPerformed(ActionEvent e) {
        long now = System.nanoTime();
        double dt = Math.min(0.05, (now - lastNano) / 1e9);
        lastNano = now;
        update(dt);
        repaint();
    }

    void update(double dt) {
        clock += dt;
        phaseTime += dt;
        fade = Math.max(0, fade - dt * 1.5);
        if (game == null) return;
        Kicker kicker = game.currentKicker();
        Keeper keeper = game.currentKeeper();

        switch (phase) {
            case AIM:
                gauge = 0.5 + 0.5 * Math.sin(clock * 3.2);         // 세기 게이지 왕복
                if (!kicker.isHuman() && phaseTime > 1.2) kicker.decide();   // CPU 는 1.2초 뒤에 결정
                if (kicker.getChoice() != null) {
                    kick(kicker, keeper);
                } else if (phaseTime > AIM_TIME) {                // 시간 초과 → 힘없이 가운데로
                    kicker.choice = Direction.CENTER;
                    kicker.setPower(0.35);
                    kick(kicker, keeper);
                }
                break;
            case FLIGHT:
                ball.update(dt);
                kicker.animate(dt);
                if (keeper.getChoice() != null) keeper.animate(dt);
                if (ball.hasArrived() && lastResult == null) {
                    lastResult = game.judge(ball, keeper);       // 골라인 통과 순간에 판정
                    ball.afterLine(lastResult);
                    setPhase(Phase.RESULT);
                }
                break;
            case RESULT:
                ball.update(dt);
                keeper.animate(dt);
                if (phaseTime > 1.6) {
                    try {
                        game.record(lastResult, kicker.getChoice());   // 결과를 다 보여준 뒤 기록 + 차례 교대
                    } catch (GameOverException ex) {                   // 수업 예제처럼 예외 처리
                        System.out.println(ex.getMessage());
                    }
                    if (game.isOver()) setPhase(Phase.OVER);
                    else newTurn();
                }
                break;
            default:
                break;
        }
    }

    private void kick(Kicker kicker, Keeper keeper) {
        ball.shoot(kicker.getChoice(), kicker.getPower());
        if (!keeper.isHuman()) keeper.decide();                  // CPU 키퍼는 차는 순간 다이빙 방향 결정
        setPhase(Phase.FLIGHT);
    }

    // ---------------- 키보드 ----------------
    @Override
    public void keyPressed(KeyEvent e) {
        int code = e.getKeyCode();
        if (phase == Phase.TITLE) {
            if (code == KeyEvent.VK_1) startMatch(true);
            if (code == KeyEvent.VK_2) startMatch(false);
            return;
        }
        if (phase == Phase.OVER) {
            if (code == KeyEvent.VK_ENTER) startMatch(onePlayer);
            if (code == KeyEvent.VK_ESCAPE) { phase = Phase.TITLE; game = null; ball.reset(); }
            return;
        }
        if (phase != Phase.AIM && phase != Phase.FLIGHT) return;
        // [다형성] 사람/CPU 상관없이 Player 배열로 돌면서, 키보드로 조종 가능한 선수만 처리
        for (Player p : game.activePlayers()) {
            if (p instanceof Controllable) {
                Controllable c = (Controllable) p;                // 형 변환 (casting)
                if (phase == Phase.FLIGHT && p instanceof Kicker) continue;   // 이미 찼음
                if (c.handleKey(code) && p instanceof Kicker) {
                    ((Kicker) p).setPower(gauge);                 // 누른 순간의 게이지 = 세기
                }
            }
        }
    }

    @Override public void keyReleased(KeyEvent e) { }
    @Override public void keyTyped(KeyEvent e) { }

    // ---------------- 화면 그리기 (Java2D) ----------------
    @Override
    protected void paintComponent(Graphics g0) {
        super.paintComponent(g0);
        Graphics2D g = (Graphics2D) g0.create();   // 복사본에 그림 → 설정(투명도 등)이 밖으로 새지 않음
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        drawStadium(g);

        // [다형성] 종류가 다른 객체들을 Drawable 하나로 묶어서 같은 draw() 호출
        Drawable[] scene;
        if (game == null) scene = new Drawable[] {goal, ball};
        else scene = new Drawable[] {goal, game.currentKeeper(), ball, game.currentKicker(), game.board};
        for (Drawable d : scene) d.draw(g);

        drawHud(g);
        if (fade > 0) {                            // 화면 전환: AlphaComposite 로 반투명하게 덮기
            Graphics2D f = (Graphics2D) g.create();
            f.setComposite(AlphaComposite.getInstance(AlphaComposite.SRC_OVER, (float) fade));
            f.setColor(new Color(5, 8, 25));
            f.fillRect(0, 0, W, H);
            f.dispose();
        }
        g.dispose();
    }

    private void drawStadium(Graphics2D g) {
        g.setPaint(new GradientPaint(0, 0, new Color(8, 12, 32), 0, 260, new Color(30, 45, 90)));   // 밤하늘
        g.fillRect(0, 0, W, 260);
        g.setColor(new Color(255, 255, 230, 70));                         // 조명탑 불빛
        for (int i = 0; i < 4; i++) g.fillOval(60 + i * 260, 40, 70, 26);
        g.setColor(new Color(20, 26, 48));                                // 관중석
        g.fillRect(0, 150, W, 110);
        for (int i = 0; i < 260; i++) {
            g.setColor(new Color(60 + (i * 37) % 120, 60 + (i * 53) % 100, 90 + (i * 29) % 110, 120));
            g.fillOval((i * 97) % W, 160 + (i * 31) % 90, 5, 5);
        }
        for (int i = 0; i < 8; i++) {                                     // 잔디 줄무늬
            g.setColor(i % 2 == 0 ? new Color(34, 110, 54) : new Color(30, 98, 48));
            g.fillRect(0, 260 + i * 35, W, 35);
        }
        g.setColor(new Color(255, 255, 255, 170));                        // 페널티 박스 라인
        g.setStroke(new BasicStroke(3));
        g.drawLine(120, 420, 840, 420);
        g.drawLine(120, 420, 200, 330);
        g.drawLine(840, 420, 760, 330);
        g.fillOval(475, 466, 10, 8);                                      // 페널티 마크
    }

    private void drawHud(Graphics2D g) {
        g.setColor(Color.WHITE);
        if (phase == Phase.TITLE) {
            g.setColor(new Color(5, 8, 25, 170));
            g.fillRoundRect(150, 195, 660, 225, 20, 20);
            banner(g, "철벽 키퍼 : PK CHAOS", 48, 250);
            g.setFont(new Font("Dialog", Font.PLAIN, 18));
            center(g, "Java Edition  ·  객체지향프로그래밍 개념 적용 버전", 290);
            g.setFont(new Font("Dialog", Font.BOLD, 22));
            center(g, "[1] 1인용 (CPU 대전)      [2] 2인용", 360);
            g.setFont(new Font("Dialog", Font.PLAIN, 15));
            center(g, "P1: A / S / D      P2: ← / ↓ / →      (왼쪽 / 가운데 / 오른쪽)", 395);
            return;
        }
        Kicker kicker = game.currentKicker();
        Keeper keeper = game.currentKeeper();
        g.setFont(new Font("Dialog", Font.BOLD, 15));
        g.drawString("키커 " + kicker.getName() + guide(kicker), 24, 510);
        String kt = "키퍼 " + keeper.getName() + guide(keeper);
        g.drawString(kt, W - 24 - g.getFontMetrics().stringWidth(kt), 510);

        if (phase == Phase.AIM) {
            int left = (int) Math.ceil(AIM_TIME - phaseTime);
            g.setFont(new Font("Dialog", Font.BOLD, 40));
            center(g, String.valueOf(Math.max(1, left)), 130);
            if (kicker.isHuman()) drawGauge(g);
        }
        if ((phase == Phase.RESULT) && lastResult != null) {
            banner(g, lastResult.label(), 64, 140);
        }
        if (phase == Phase.OVER) {
            g.setColor(new Color(5, 8, 25, 170));
            g.fillRoundRect(250, 170, 460, 135, 20, 20);
            banner(g, game.winnerName() + " 승리!", 56, 230);
            g.setFont(new Font("Dialog", Font.PLAIN, 18));
            g.setColor(Color.WHITE);
            center(g, "Enter: 다시 하기     Esc: 타이틀", 280);
        }
    }

    private String guide(Player p) {
        return p instanceof Controllable ? " (" + ((Controllable) p).keyGuide() + ")" : "";
    }

    private void drawGauge(Graphics2D g) {
        int x = 24, y = 450, w = 200, h = 16;
        g.setColor(new Color(0, 0, 0, 150));
        g.fillRoundRect(x, y, w, h, 8, 8);
        g.setPaint(new GradientPaint(x, 0, new Color(34, 197, 94), x + w, 0, new Color(239, 68, 68)));
        g.fillRoundRect(x, y, (int) (w * gauge), h, 8, 8);
        g.setColor(Color.WHITE);
        g.setFont(new Font("Dialog", Font.BOLD, 12));
        g.drawString("세기 (너무 세면 실축)", x, y - 6);
    }

    private void banner(Graphics2D g, String text, int size, int y) {
        g.setFont(new Font("Dialog", Font.BOLD, size));
        g.setColor(new Color(0, 0, 0, 140));
        center(g, text, y + 3);
        g.setColor(Color.WHITE);
        center(g, text, y);
    }

    private void center(Graphics2D g, String s, int y) {
        g.drawString(s, (W - g.getFontMetrics().stringWidth(s)) / 2, y);
    }

    // 테스트용: 현재 단계 확인
    Phase getPhase() { return phase; }
    PenaltyGame getGame() { return game; }
}
