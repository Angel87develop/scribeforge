/// Below the map: its size on the screen.

import { t } from "../../../shared/i18n";
import { IconFit, IconMinus, IconPlus } from "../../../shared/ui/Icons";
import { useEditor } from "../hooks/useEditor";

export function ZoomBar() {
    const editor = useEditor();
    const button = (title: string, icon: React.ReactNode, onClick: () => void) => (
        <button type="button" className="rm-button" title={title} aria-label={title} onClick={onClick}>
            {icon}
        </button>
    );
    return (
        <div className="rm-float wm-zoom">
            {button(t("Smaller (-)"), <IconMinus size={14} />, () => editor.zoom(1 / 1.35))}
            <output>{Math.round(editor.view.scale * 100)} %</output>
            {button(t("Bigger (+)"), <IconPlus size={14} />, () => editor.zoom(1.35))}
            {button(t("See the whole map (0)"), <IconFit size={15} />, () => editor.fit())}
        </div>
    );
}
