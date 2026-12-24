// 文献迁移助手 v1.0.2
// 把 EndNote / 小绿鲸 / NoteExpress / Mendeley 等导出的文献文件（EndNote XML、RIS、BibTeX 等）
// 批量导入 Zotero：一次选多个文件，自动识别格式，导完报数。
// 作者：小猫Lolita日记
var ZoteroMigrate = {
	id: null,
	version: null,
	rootURI: null,
	initialized: false,
	addedIDs: ["zotero-migrate-menuitem", "zotero-migrate-sep"],

	init({ id, version, rootURI }) {
		if (this.initialized) return;
		this.id = id;
		this.version = version;
		this.rootURI = rootURI;
		this.initialized = true;
	},

	log(msg) {
		Zotero.debug("文献迁移助手: " + msg);
	},

	addToAllWindows() {
		for (let win of Zotero.getMainWindows()) {
			if (!win.ZoteroPane) continue;
			this.addToWindow(win);
		}
	},

	addToWindow(window) {
		let doc = window.document;
		if (doc.getElementById("zotero-migrate-menuitem")) return;
		let popup = doc.getElementById("menu_ToolsPopup");
		if (!popup) return;
		try {
			let sep = doc.createXULElement("menuseparator");
			sep.id = "zotero-migrate-sep";
			let item = doc.createXULElement("menuitem");
			item.id = "zotero-migrate-menuitem";
			item.setAttribute("label", "文献迁移助手…");
			item.addEventListener("command", () => {
				ZoteroMigrate.run(window);
			});
			popup.appendChild(sep);
			popup.appendChild(item);
		}
		catch (e) {
			this.log("addToWindow error " + e);
		}
	},

	removeFromWindow(window) {
		let doc = window.document;
		for (let id of this.addedIDs) {
			try {
				let el = doc.getElementById(id);
				if (el) el.remove();
			}
			catch (e) {}
		}
	},

	removeFromAllWindows() {
		for (let win of Zotero.getMainWindows()) {
			if (!win.ZoteroPane) continue;
			this.removeFromWindow(win);
		}
	},

	_newFile(path) {
		let f = Components.classes["@mozilla.org/file/local;1"]
			.createInstance(Components.interfaces.nsIFile);
		f.initWithPath(path);
		return f;
	},

	_leafName(path) {
		let s = String(path);
		let i = Math.max(s.lastIndexOf("\\"), s.lastIndexOf("/"));
		return i >= 0 ? s.slice(i + 1) : s;
	},

	// 逐个文件导入
	async importFiles(paths) {
		let result = { success: 0, failed: 0, files: [], errors: [] };
		let total = paths.length;
		let pw = null;
		try {
			pw = new Zotero.ProgressWindow({ closeOnClick: true });
			pw.changeHeadline("文献迁移助手");
			pw.show();
		}
		catch (e) { pw = null; }

		for (let i = 0; i < total; i++) {
			let p = paths[i];
			let leaf = this._leafName(p);
			let line = null;
			try { if (pw) line = new pw.ItemProgress("document", leaf); }
			catch (e) { line = null; }

			try {
				let file = this._newFile(p);
				if (!file.exists()) throw new Error("文件不存在");
				let translation = new Zotero.Translate.Import();
				translation.setLocation(file);
				let translators = await translation.getTranslators();
				if (!translators || !translators.length) {
					throw new Error("认不出这个文件的格式（支持 EndNote XML、RIS、BibTeX 等 Zotero 导入格式）");
				}
				translation.setTranslator(translators[0]);
				await translation.translate({
					libraryID: Zotero.Libraries.userLibraryID,
					collections: null,
				});
				let n = translation.newItems ? translation.newItems.length : 0;
				result.success += n;
				result.files.push({ file: leaf, translator: translators[0].label, items: n });
				if (line) { try { line.setProgress(100); } catch (e) {} }
			}
			catch (err) {
				result.failed++;
				result.errors.push(leaf + "：" + (err && err.message ? err.message : err));
				if (line) { try { line.setError(); } catch (e) {} }
			}
			try { if (pw) pw.changeHeadline("文献迁移助手 " + (i + 1) + " / " + total); }
			catch (e) {}
		}

		try { if (pw) pw.startCloseTimer(6000); }
		catch (e) {}
		this.log("import done: " + JSON.stringify({ success: result.success, failed: result.failed }));
		return result;
	},

	async run(window) {
		try {
			let { FilePicker } = ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
			let fp = new FilePicker();
			fp.init(window, "选要迁移的文献文件（EndNote XML / RIS / BibTeX 等，可多选）", fp.modeOpenMultiple);
			fp.appendFilter("文献导出文件（XML / RIS / BibTeX）", "*.xml; *.ris; *.bib; *.bibtex; *.nbib; *.enw");
			fp.appendFilters(fp.filterAll);
			let r = await fp.show();
			if (r !== fp.returnOK) return;
			let paths = fp.files || [];
			if (!paths.length) return;

			let res = await this.importFiles(paths);
			let lines = [];
			for (let f of res.files) lines.push("✓ " + f.file + " [" + f.translator + "] 导入 " + f.items + " 条");
			for (let e of res.errors) lines.push("✗ " + e);
			lines.push("");
			lines.push("共导入 " + res.success + " 条" + (res.failed ? "，" + res.failed + " 个文件失败" : ""));
			Services.prompt.alert(window, "文献迁移助手", lines.join("\n"));
		}
		catch (e) {
			this.log("run error " + e);
			try { Services.prompt.alert(window, "文献迁移助手", "出错了：" + e); }
			catch (e2) {}
		}
	},
};
