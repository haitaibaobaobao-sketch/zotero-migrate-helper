var ZoteroMigrate;

function log(msg) {
	Zotero.debug("文献迁移助手: " + msg);
}

function install() {
	log("Installed");
}

// 开发自测开关：测试机器上的标记文件
function autotestEnabled() {
	try {
		let f = Components.classes["@mozilla.org/file/local;1"].createInstance(Components.interfaces.nsIFile);
		f.initWithPath("D:\\zotero-test-profile\\.migrate-autotest");
		return f.exists();
	}
	catch (e) { return false; }
}

async function startup({ id, version, rootURI }) {
	log("Starting " + version);
	Services.scriptloader.loadSubScript(rootURI + "migrate.js");
	ZoteroMigrate.init({ id, version, rootURI });
	ZoteroMigrate.addToAllWindows();

	if (autotestEnabled()) {
		setTimeout(async () => {
			try {
				let win = Zotero.getMainWindow();
				let item = win.document.getElementById("zotero-migrate-menuitem");
				log("AUTOTEST menuitem=" + (item ? item.getAttribute("label") : "MISSING"));

				let ris = [
					"TY  - JOUR",
					"TI  - Deep learning",
					"AU  - LeCun, Yann",
					"AU  - Bengio, Yoshua",
					"AU  - Hinton, Geoffrey",
					"PY  - 2015",
					"JO  - Nature",
					"VL  - 521",
					"IS  - 7553",
					"SP  - 436",
					"EP  - 444",
					"DO  - 10.1038/nature14539",
					"ER  - ",
					"",
				].join("\r\n");
				let bib = [
					"@article{vaswani2017attention,",
					"  title={Attention is all you need},",
					"  author={Vaswani, Ashish and Shazeer, Noam and Parmar, Niki},",
					"  journal={Advances in Neural Information Processing Systems},",
					"  volume={30},",
					"  year={2017}",
					"}",
					"",
				].join("\r\n");
				let f1 = "D:\\zotero-test-profile\\autotest-migrate.ris";
				let f2 = "D:\\zotero-test-profile\\autotest-migrate.bib";
				await Zotero.File.putContentsAsync(f1, ris);
				await Zotero.File.putContentsAsync(f2, bib);

				let res = await ZoteroMigrate.importFiles([f1, f2]);
				log("AUTOTEST result=" + JSON.stringify(res));
			}
			catch (e) {
				log("AUTOTEST err " + e + " " + (e.stack || ""));
			}
		}, 5000);
	}
}

function onMainWindowLoad({ window }) {
	ZoteroMigrate.addToWindow(window);
}

function onMainWindowUnload({ window }) {
	ZoteroMigrate.removeFromWindow(window);
}

function shutdown() {
	if (ZoteroMigrate) {
		ZoteroMigrate.removeFromAllWindows();
	}
	ZoteroMigrate = undefined;
}

function uninstall() {
	log("Uninstalled");
}
