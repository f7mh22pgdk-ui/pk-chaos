import javax.swing.JFrame;
import javax.swing.SwingUtilities;

// ============================================================
// 프로그램 시작점 (main)
//  실행: javac -encoding UTF-8 *.java  →  java PKChaos
// ============================================================
public class PKChaos {
    public static void main(String[] args) {
        SwingUtilities.invokeLater(new Runnable() {     // [익명 클래스] Swing 은 이벤트 스레드에서 시작
            @Override
            public void run() {
                JFrame frame = new JFrame("철벽 키퍼 : PK CHAOS (Java Edition)");
                GamePanel panel = new GamePanel();
                frame.add(panel);
                frame.pack();
                frame.setResizable(false);
                frame.setLocationRelativeTo(null);
                frame.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
                frame.setVisible(true);
                panel.requestFocusInWindow();
                panel.start();
            }
        });
    }
}
