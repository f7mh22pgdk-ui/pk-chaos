import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Graphics2D;

// ============================================================
// 골대 - Drawable 구현
// ============================================================
public class Goal implements Drawable {
    static final int LEFT = 300, RIGHT = 660, BAR_Y = 170, LINE_Y = 330;
    static final double HALF_WIDTH = 180, BAR_HEIGHT = 160;

    @Override
    public void draw(Graphics2D g) {
        g.setColor(new Color(255, 255, 255, 40));         // 그물
        g.setStroke(new BasicStroke(1));
        for (int x = LEFT; x <= RIGHT; x += 18) g.drawLine(x, BAR_Y, x + (480 - x) / 8, BAR_Y - 30);
        for (int y = BAR_Y - 30; y <= LINE_Y; y += 16) g.drawLine(LEFT, y, RIGHT, y);
        g.setColor(Color.WHITE);                          // 골대 (두 기둥 + 크로스바)
        g.setStroke(new BasicStroke(8, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND));
        g.drawLine(LEFT, LINE_Y, LEFT, BAR_Y);
        g.drawLine(RIGHT, LINE_Y, RIGHT, BAR_Y);
        g.drawLine(LEFT, BAR_Y, RIGHT, BAR_Y);
        g.setStroke(new BasicStroke(3));                  // 골라인
        g.drawLine(180, LINE_Y, 780, LINE_Y);
    }
}
