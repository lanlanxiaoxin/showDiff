import { open } from "@tauri-apps/plugin-dialog";
import { listFolderPairs } from "../api";
import type { FolderPairEntry } from "../types";

interface Props {
  pairs: FolderPairEntry[];
  onPairsChange: (pairs: FolderPairEntry[]) => void;
  onSelectPair: (pair: FolderPairEntry) => void;
}

export function FolderComparePanel({
  pairs,
  onPairsChange,
  onSelectPair,
}: Props) {
  const scanFolders = async () => {
    const left = await open({
      directory: true,
      title: "选择左侧目录",
    });
    if (!left || typeof left !== "string") return;
    const right = await open({
      directory: true,
      title: "选择右侧目录",
    });
    if (!right || typeof right !== "string") return;

    try {
      const result = await listFolderPairs(left, right);
      onPairsChange(result);
    } catch (e) {
      alert(String(e));
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="border-b border-[#30363d] px-4 py-3">
        <h2 className="text-lg font-medium">目录对比（Phase 2）</h2>
        <p className="mt-1 text-sm text-[#8b949e]">
          扫描两个目录的文件差异，点击条目打开单文件对比。tree-sitter
          上下文裁剪将在后续版本加入。
        </p>
        <button
          type="button"
          className="mt-3 rounded bg-[#238636] px-4 py-2 text-sm hover:bg-[#2ea043]"
          onClick={scanFolders}
        >
          选择目录并扫描
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {pairs.length === 0 ? (
          <p className="p-4 text-sm text-[#8b949e]">尚未扫描目录</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-[#161b22] text-[#8b949e]">
              <tr>
                <th className="px-4 py-2">路径</th>
                <th className="px-4 py-2">状态</th>
                <th className="px-4 py-2">操作</th>
              </tr>
            </thead>
            <tbody>
              {pairs.map((pair) => (
                <tr
                  key={pair.relative_path}
                  className="border-t border-[#21262d] hover:bg-[#161b22]"
                >
                  <td className="px-4 py-2 font-mono text-xs">
                    {pair.relative_path}
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={
                        pair.status === "modified"
                          ? "text-[#f0c674]"
                          : pair.status === "left_only"
                            ? "text-[#f85149]"
                            : "text-[#3fb950]"
                      }
                    >
                      {pair.status}
                    </span>
                  </td>
                  <td className="px-4 py-2">
                    {pair.left_path && pair.right_path ? (
                      <button
                        type="button"
                        className="text-[#58a6ff] hover:underline"
                        onClick={() => onSelectPair(pair)}
                      >
                        对比
                      </button>
                    ) : (
                      <span className="text-[#6e7681]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
