import java.awt.Color;
import java.awt.Font;
import java.awt.Graphics2D;
import java.util.ArrayList;

// ============================================================
// 점수판 - 결과 기록에 ArrayList (수업: 자료구조 클래스) 사용
// ============================================================
public class Scoreboard implements Drawable {
    private final ArrayList<Result> p1 = new ArrayList<Result>();
    private final ArrayList<Result> p2 = new ArrayList<Result>();
    // 각 선수가 찬 방향 기록 → 상대 CPU 키퍼가 예측에 사용
    final ArrayList<Direction> shots1 = new ArrayList<Direction>();
    final ArrayList<Direction> shots2 = new ArrayList<Direction>();
    private String name1 = "P1", name2 = "P2";

    void setNames(String n1, String n2) { name1 = n1; name2 = n2; }

    // [method overloading] 결과만 기록 / 방향까지 기록
    void record(int side, Result r) {
        (side == 1 ? p1 : p2).add(r);
    }

    void record(int side, Result r, Direction shot) {
        record(side, r);
        (side == 1 ? shots1 : shots2).add(shot);
    }

    ArrayList<Result> list(int side) { return side == 1 ? p1 : p2; }

    int kicks(int side) { return list(side).size(); }

    int goals(int side) {
        int n = 0;
        for (Result r : list(side)) if (r.isGoal()) n++;
        return n;
    }

    void clear() {
        p1.clear(); p2.clear(); shots1.clear(); shots2.clear();
    }

    @Override
    public void draw(Graphics2D g) {
        g.setColor(new Color(10, 14, 30, 210));
        g.fillRoundRect(300, 14, 360, 70, 14, 14);
        g.setFont(new Font("Dialog", Font.BOLD, 26));
        g.setColor(Color.WHITE);
        String score = goals(1) + " : " + goals(2);
        g.drawString(score, 480 - g.getFontMetrics().stringWidth(score) / 2, 46);
        g.setFont(new Font("Dialog", Font.BOLD, 14));
        g.drawString(name1, 316, 42);
        g.drawString(name2, 644 - g.getFontMetrics().stringWidth(name2), 42);
        drawDots(g, p1, 316);
        drawDots(g, p2, 560);
    }

    // 차기 결과 동그라미 (골 = 초록, 실패 = 빨강, 남은 차례 = 회색)
    private void drawDots(Graphics2D g, ArrayList<Result> list, int x0) {
        int n = Math.max(5, list.size());
        for (int i = 0; i < Math.min(n, 8); i++) {
            int idx = list.size() > 8 ? list.size() - 8 + i : i;
            if (idx < list.size()) g.setColor(list.get(idx).isGoal() ? new Color(34, 197, 94) : new Color(239, 68, 68));
            else g.setColor(new Color(255, 255, 255, 60));
            g.fillOval(x0 + i * 11, 60, 9, 9);
        }
    }
}
