// ============================================================
// [enum] 한 번 찬 슛의 결과
// ============================================================
public enum Result {
    GOAL("골!"), SAVE("선방!"), POST("골대!"), MISS("실축!");

    final private String label;

    Result(String label) { this.label = label; }

    public String label() { return label; }

    public boolean isGoal() { return this == GOAL; }
}
