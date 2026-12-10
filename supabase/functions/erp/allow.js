// Minimum role for each action - copied verbatim from ERP.js ERP_ALLOW (build b261002-1321).
// Anything not listed is refused with "Unknown action", which the page reads
// as "this page is older than the server" (UI:8083).

export const ERP_ROLES = {
  owner:       { label: 'Owner',       rank: 4 },
  shareholder: { label: 'Shareholder', rank: 3 },
  manager:     { label: 'Manager',     rank: 2 },
  sales:       { label: 'Sales',       rank: 1 },
};

// owner 14 Oct 2026 (wholesale): no discount limit by default for anyone; a per-person limit set on purpose in Users still applies
export const ERP_DISCOUNT_CAP = { owner: 100, shareholder: 100, manager: 100, sales: 100 };

// 001 called the lowest role `staff`; it is the sheet's `sales`.
export function normRole(r) {
  const v = String(r || '').trim().toLowerCase();
  return v === 'staff' ? 'sales' : v;
}

export function roleAtLeast(role, needed) {
  const a = ERP_ROLES[normRole(role)], b = ERP_ROLES[needed];
  return !!(a && b && a.rank >= b.rank);
}

export const ERP_ALLOW = {
  // everyone who is signed in at all
  erpBundle: 'sales', erpCatalog: 'sales', erpFormOptions: 'sales',
  erpLookupCustomer: 'sales', erpCreateInvoice: 'sales', erpHolds: 'sales', erpHoldGet: 'sales', erpHoldSend: 'sales', erpHoldConfirm: 'sales', erpHoldCancel: 'sales', erpInvoiceWaSend: 'sales', erpInvoiceEdit: 'manager',
  // crm-1 (handlers/crm.js): each call checks the finer role itself
  erpCrm: 'sales', erpCrmTimeline: 'sales', erpCrmViews: 'sales', erpCrmViewSave: 'sales', erpCrmViewRemove: 'sales', erpCrmFields: 'sales', erpCrmFieldSave: 'owner', erpCrmFieldRemove: 'owner',
  erpCrmExtraSave: 'sales', erpCrmCompanies: 'sales', erpCrmCompany: 'sales', erpCrmCompanySave: 'manager', erpCrmCompanyLink: 'sales', erpCrmDupes: 'manager', erpCrmDupCheck: 'sales', erpCrmDupeOk: 'manager',
  erpCrmEvents: 'owner', erpCrmHooks: 'owner', erpCrmHookSave: 'owner', erpCrmHookRemove: 'owner', erpCrmHookTest: 'owner', erpCrmRules: 'owner', erpCrmRuleSave: 'owner', erpCrmRuleRemove: 'owner',
  erpCrmRemove: 'manager', erpCrmBin: 'manager', erpCrmRestore: 'manager', erpCrmHideSet: 'owner', erpCrmCalendar: 'sales', erpCrmCalLink: 'owner', erpCrmAi: 'sales',
  erpRecentInvoices: 'sales', erpCustomers: 'sales', erpSaveCustomer: 'sales',
  erpDaySales: 'sales', erpProduct: 'sales', erpGetTheme: 'sales',
  erpSetTheme: 'sales', erpToday: 'sales', erpDiscontinued: 'sales',

  // running the shop
  erpReceiveStock: 'manager', erpReceiveShipment: 'manager', erpReceivePreview: 'manager',
  erpAdjustStock: 'manager', erpStockHistory: 'manager',
  erpSaveProduct: 'manager', erpSetProductStatus: 'manager',
  erpWebOrders: 'manager', erpEnterWebOrder: 'manager',
  erpMarkWebOrderEntered: 'manager', erpWebOrderInvoices: 'manager', erpSettingsLists: 'manager', erpListAddValue: 'manager',

  // the money
  erpCostBook: 'manager', erpSaveCostRows: 'manager',
  erpSaveCostSettings: 'manager', erpVoidInvoice: 'shareholder',
  erpSettingsFull: 'manager', erpLookupAdd: 'manager',
  erpLookupRemove: 'manager', erpConfigSet: 'shareholder',
  erpApplyReorderLevels: 'shareholder', erpTool: 'shareholder',
  erpMergeCustomers: 'shareholder', erpSelfTest: 'shareholder',
  erpBusinesses: 'sales', erpSetBusiness: 'manager',
  erpPeople: 'shareholder', erpAddPerson: 'shareholder',
  erpApproveDevice: 'shareholder', erpRevokePerson: 'shareholder',
  erpDashboardData: 'shareholder', erpLookupUsage: 'shareholder', erpFdDash: 'shareholder', erpFd22Analytics: 'shareholder', erpFdInventory: 'sales', erpFd19Profit: 'sales', erpFdCards: 'sales', erpInbox: 'sales', erpInboxOpen: 'sales', erpInboxSend: 'sales', erpInboxMode: 'sales', erpInboxContact: 'sales', erpInboxAssist: 'sales', erpInboxTasks: 'sales', erpPhoneAlerts: 'sales', erpPhoneAlertsOn: 'sales', erpPhoneAlertsOff: 'sales', erpPhoneAlertsTest: 'sales', erpOrderAlertTest: 'owner', erpChatReviews: 'sales', erpInboxLearn: 'manager', erpCustomerGroups: 'manager', erpWaNumbers: 'manager', erpWaNumberAdd: 'shareholder', erpWaNumberSet: 'shareholder', erpWaNumberRemove: 'shareholder', erpInboxChannels: 'manager', erpInboxPullOld: 'manager', erpBalanceSheet: 'shareholder', erpProductFields: 'sales', erpProductFieldsSave: 'shareholder', erpProductAi: 'sales', erpProductAiSave: 'manager', erpSiteRead: 'shareholder', erpSitePages: 'manager', erpSitePageAct: 'shareholder', erpWebPrices: 'shareholder', erpWebPriceSync: 'shareholder', erpPoPay: 'shareholder', erpBalanceOpen: 'shareholder', erpInboxChannelSave: 'shareholder', erpInboxChannelAct: 'shareholder', erpInboxGoLive: 'shareholder', erpInboxProfile: 'manager', erpAgentDesk: 'manager', erpInboxKb: 'manager', erpShopOffers: 'manager', erpChatOrders: 'sales', erpLandingPages: 'manager', erpLandingSave: 'manager', erpLandingDrafts: 'sales', erpLandingDraftAct: 'sales', erpOrderShield: 'manager', erpOrderShieldSet: 'manager', erpPixel: 'manager', erpPixelSet: 'shareholder', erpPixelTest: 'shareholder', erpChatOrderAct: 'sales', erpInboxLeads: 'sales', erpInboxBroadcasts: 'manager', erpInboxFollowups: 'manager', erpInboxComments: 'sales', erpSavedReplies: 'sales', erpInboxStats: 'manager', erpInboxDigest: 'manager', erpAiWork: 'shareholder', erpInboxExport: 'sales', erpInboxGroups: 'manager', erpMetaConnect: 'shareholder', erpMetaStart: 'shareholder', erpMetaRefresh: 'shareholder', erpMetaUse: 'shareholder', erpMetaDisconnect: 'shareholder', erpInboxTemplates: 'shareholder', erpInboxFeatures: 'sales', erpInboxFeatureMap: 'sales', erpPlatformInboxPlan: 'owner', erpBookings: 'sales', erpBookingAct: 'sales', erpVideoShots: 'shareholder', erpVideoPlan: 'shareholder', erpVideoPackSet: 'shareholder', erpSeo: 'shareholder', erpSeoRun: 'shareholder', erpSeoSitesSave: 'shareholder', erpSeoAdvise: 'shareholder', erpContentDesk: 'sales', erpClinic: 'manager', erpClinicSlots: 'manager', erpClinicPatients: 'manager', erpClinicPatient: 'manager', erpClinicDoctorSave: 'manager', erpClinicHoursSave: 'manager', erpClinicOffSave: 'manager', erpClinicOffStrike: 'manager', erpClinicPatientSave: 'manager', erpClinicPhotoAdd: 'manager', erpClinicDoctorPhoto: 'manager', erpClinicPhotoUrl: 'manager', erpClinicPhotoStrike: 'manager', erpClinicBook: 'manager', erpClinicAct: 'manager', erpClinicConnect: 'manager', erpClinicConnectState: 'manager', erpClinicConnectQr: 'manager', erpClinicRx: 'manager', erpClinicRxHtml: 'manager', erpClinicRxSave: 'manager', erpClinicRxFinal: 'manager', erpClinicRxPdf: 'manager', erpClinicRxSend: 'manager', erpClinicRxAmend: 'manager', erpClinicRxList: 'manager', erpClinicRxProducts: 'manager', erpClinicSettingsSave: 'manager', erpStudio: 'manager', erpStudioProject: 'manager', erpStudioAsk: 'manager', erpStudioFinish: 'manager', erpStudioVideoUrl: 'manager', erpStudioRules: 'manager', erpStudioRuleSave: 'manager', erpStudioRuleRemove: 'manager', erpStudioForget: 'manager', erpStudioPhone: 'manager', erpStudioRefUpload: 'manager', erpStudioRefConfirm: 'manager', erpStudioRefSet: 'manager', erpStudioRefRemove: 'manager', erpContentStudioRefs: 'owner', erpContentVideoUrl: 'sales', erpContentHandlersSave: 'manager', erpContentVideoUploadUrl: 'owner', erpContentVideoSave: 'owner', erpContentVideoSend: 'manager', erpContentStudioUploadUrl: 'owner', erpContentStudioSave: 'owner', erpContentChannels: 'sales', erpContentRulesSave: 'manager', erpContentStop: 'manager', erpContentCancel: 'manager', erpContentConnect: 'manager', erpContentDrafts: 'sales', erpContentSeries: 'sales', erpContentPosts: 'sales', erpContentDraftDecide: 'manager', erpContentDraftAutofix: 'manager', erpContentSchedule: 'sales', erpContentPostView: 'sales', erpBrandDesk: 'owner', erpBrandDeskPostView: 'owner', erpBrandDeskLine: 'owner', erpBrandDeskSites: 'owner', erpBrandDeskSitesRun: 'owner', erpBrandDeskSiteSave: 'owner', erpBrandDeskBizSave: 'owner', erpBrandDeskInbox: 'owner', erpBrandDeskThread: 'owner', erpBrandDeskThreadSummary: 'owner', erpBrandDeskContact: 'owner', erpBrandDeskSaved: 'owner', erpBrandDeskSavedSave: 'owner', erpBrandDeskAudio: 'owner', erpBrandDeskReply: 'owner', erpBrandDeskReplyDraft: 'owner', erpBrandDeskThreadDone: 'owner', erpBrandDeskChannels: 'owner', erpBrandDeskChannelSave: 'owner', erpBrandDeskChannelTest: 'owner', erpBrandDeskWaQr: 'owner', erpBrandDeskFbConnect: 'owner', erpBrandDeskCockpit: 'owner', erpBrandDeskShorts: 'owner', erpBrandDeskMakeShorts: 'owner', erpBrandDeskVideos: 'owner', erpBrandDeskPeople: 'owner', erpBrandDeskPerson: 'owner', erpBrandDeskMedia: 'owner', erpBrandDeskAttach: 'owner', erpBrandDeskMediaPreview: 'owner', erpBrandDeskNews: 'owner', erpBrandDeskDraftRepick: 'owner', erpBrandDeskMediaKeep: 'owner', erpBrandDeskReels: 'owner', erpBrandDeskReelScript: 'owner', erpBrandDeskReelPhoto: 'owner', erpBrandDeskReelVoice: 'owner', erpBrandDeskReelEdit: 'owner', erpBrandDeskReelRender: 'owner', erpBrandDeskReelDrafts: 'owner', erpBrandDeskRoutine: 'owner', erpBrandDeskPlan: 'owner', erpBrandDeskFit: 'owner', erpBrandDeskDraftFix: 'owner', erpBrandDeskDraftAutofix: 'owner', erpBrandDeskDoc: 'owner', erpBrandDeskCycles: 'owner', erpBrandDeskSeries: 'owner', erpBrandDeskSeriesAct: 'owner', erpBrandDeskVoiceIdeas: 'owner', erpBrandDeskVoiceAct: 'owner', erpBrandDeskRoutineSlot: 'owner', erpBrandDeskRoutineLevel: 'owner', erpBrandDeskRoutineReset: 'owner', erpBrandDeskRoutinePlace: 'owner', erpBrandDeskRoutineFill: 'owner', erpBrandDeskResults: 'owner', erpBrandDeskStyles: 'owner', erpBrandDeskStyleAdd: 'owner', erpBrandDeskStyleSet: 'owner', erpBrandDeskStyleCreator: 'owner', erpBrandDeskStyleScout: 'owner', erpBrandDeskStyleVideo: 'owner', erpBrandDeskAudience: 'owner', erpBrandDeskAudienceSave: 'owner', erpBrandDeskLi: 'owner', erpBrandDeskLiAdd: 'owner', erpBrandDeskLiMark: 'owner', erpBrandDeskLiKill: 'owner', erpBrandDeskLiPull: 'owner', erpBrandDeskCritiques: 'owner', erpBrandDeskCritique: 'owner', erpBrandDeskCritiqueApply: 'owner', erpBrandDeskLessonSet: 'owner', erpBrandDeskStudy: 'owner', erpBrandDeskUpload: 'owner', erpBrandDeskIdeaPost: 'owner', erpBrandDeskNewsRun: 'owner', erpBrandDeskNewsMake: 'owner', erpBrandDeskAddLead: 'owner', erpBrandDeskToLeads: 'owner', erpBrandDeskIdeas: 'owner', erpBrandDeskNotes: 'owner', erpBrandDeskIdea: 'owner', erpBrandDeskIdeaToBoard: 'owner', erpBrandDeskBoard: 'owner', erpBrandDeskCard: 'owner', erpBrandDeskMove: 'owner', erpBrandDeskDone: 'owner', erpBrandDeskPost: 'owner', erpBrandDeskDecide: 'owner', erpBrandDeskSetup: 'owner', erpBrandDeskHello: 'owner', erpBrandDeskSettings: 'owner', erpBrandDeskWeights: 'owner', erpBrandDeskCadence: 'owner', erpBrandDeskLint: 'owner', erpBrandDeskDrafts: 'owner', erpBrandDeskMakeDrafts: 'owner', erpBrandDeskDraftDecide: 'owner', erpBrandDeskMakeCards: 'owner', erpBrandDeskCards: 'owner', erpBrandDeskListen: 'owner', erpBrandDeskListenPull: 'owner', erpBrandDeskListenPaste: 'owner', erpBrandDeskListenIdeas: 'owner', erpBrandDeskListenChannel: 'owner', erpBrandDeskListenToLead: 'owner',  erpLineMargins: 'sales', erpCommissionSales: 'sales', erpFdHead: 'sales', erpNavigator: 'sales', erpShipments: 'manager', erpShipment: 'manager', erpLots: 'manager', erpPoStage: 'manager', erpProductSizes: 'manager', erpLotFunding: 'shareholder', erpLotFund: 'shareholder', erpLotFundVoid: 'shareholder', erpHolding: 'shareholder', erpHoldingSave: 'shareholder', erpCommission: 'sales', erpShipmentLateCost: 'manager', erpShipmentCostVoid: 'manager', erpShipmentReprice: 'manager', erpShipmentRepriceCheck: 'manager', erpInvestorLink: 'shareholder', erpInvestorLinkOff: 'shareholder', erpSystemCheck: 'shareholder', erpAnalytics: 'shareholder', erpCashUp: 'shareholder', erpCashUps: 'shareholder', erpPreorders: 'sales', erpFollowups: 'sales', erpSellers: 'sales', erpFollowupSave: 'sales', erpFollowupDone: 'sales', erpCustomerInsight: 'sales', erpCustomerErase: 'shareholder', erpPreorderSave: 'sales', erpPreorderPay: 'sales', erpPreorderLink: 'manager', erpPreorderFulfil: 'sales', erpPreorderCancel: 'manager', erpAskingPrices: 'manager', erpAskingSave: 'shareholder', erpAskingApply: 'manager', erpCommissionRuleSave: 'shareholder', erpCommissionRuleVoid: 'shareholder', erpCommissionPay: 'shareholder',
  erpDues: 'manager', erpRecordPayment: 'manager', erpRebuildDues: 'shareholder',
  erpMoney: 'shareholder', erpCourier: 'manager', erpLinkWebOrder: 'manager',
  erpReorderPlan: 'manager',
  erpStudioRefLink: 'manager',   // studioref-2: a reference video as a link (Content desk Studio)
  // studiosteps-1: the step-by-step Studio (idea -> pictures -> scene cards -> video); the engine's call is owner + engine key
  erpStudioStepsStart: 'manager', erpStudioSteps: 'manager', erpStudioStepGo: 'manager', erpStudioPicSet: 'manager', erpStudioPicRedo: 'manager', erpStudioPicsAsk: 'manager', erpStudioPicsMore: 'manager', erpStudioCardsMake: 'manager', erpStudioCardSave: 'manager', erpStudioCardAsk: 'manager', erpStudioCardMove: 'manager', erpStudioCardAdd: 'manager', erpStudioCardRemove: 'manager', erpStudioStepVideo: 'manager', erpContentStudioSteps: 'owner',
  // studiomanual-1: the Studio's manual mode (story -> pictures from chosen sources -> clips -> the complete video); engine call = owner + engine key
  erpStudioManualStart: 'manager', erpStudioManual: 'manager', erpStudioManualSources: 'manager', erpStudioManualGo: 'manager', erpStudioManualScene: 'manager', erpStudioManualSplit: 'manager', erpStudioManualSceneAsk: 'manager', erpStudioManualPic: 'manager', erpStudioManualPlace: 'manager', erpStudioManualSave: 'manager', erpStudioManualLibrary: 'manager', erpStudioManualUseSaved: 'manager', erpStudioManualClip: 'manager', erpStudioManualJoin: 'manager', erpContentStudioManual: 'owner',
  erpSales: 'sales', erpInvoicePdf: 'sales',
  erpReturnPreview: 'manager', erpReturnGoods: 'manager', erpFixInvoice: 'manager',
  erpCancelInvoice: 'manager',
  erpPoCreate: 'manager', erpPoList: 'manager', erpPoClose: 'manager', erpPoArrive: 'manager',
  erpPoLineClose: 'manager', erpPoDiffDecide: 'manager', erpPoSettle: 'shareholder',
  erpPnl: 'shareholder',
  erpSfPayouts: 'manager', erpSfPayoutLines: 'manager', erpSfConfirmMatches: 'manager',
  erpCustomerStatement: 'sales', erpStatementPdf: 'sales', erpDueReminded: 'sales',
  erpQuoteBoot: 'sales', erpQuoteList: 'sales', erpQuoteGet: 'sales', erpQuoteSave: 'sales',
  erpQuoteDuplicate: 'sales', erpQuoteAsset: 'sales', erpBrandLogo: 'sales',
  erpBrandLogoClear: 'shareholder', erpQuoteSnippetsSave: 'manager',
  erpQuoteSettingsSave: 'shareholder', erpQuoteProfileSave: 'shareholder',
  erpQuoteAssetUpload: 'shareholder',
  erpQuoteItemsImport: 'shareholder', erpLetterheadSave: 'shareholder',
  erpCampaignAudience: 'manager', erpCampaignCreate: 'manager', erpCampaignGet: 'manager',
  erpCampaignList: 'manager', erpCampaignMark: 'manager', erpCampaignOptOut: 'manager',
  erpWaProductPdf: 'manager',
  erpEvoSetup: 'shareholder', erpEvoQr: 'shareholder', erpEvoLogout: 'shareholder', erpEvoStatus: 'manager',
  erpProductListShare: 'manager', erpShareFile: 'manager', erpEvoUpload: 'manager',
  erpEvoCampaignStart: 'manager', erpEvoSendBatch: 'manager',
  // record pages and search (redesign phase 2)
  erpInvoice: 'sales', erpCustomerPage: 'sales', erpSearch: 'sales',
  // product page and stock count (redesign phase 3)
  erpProductPage: 'sales', erpStockCount: 'manager',
  erpProductPhoto: 'manager', erpProductPhotoUrl: 'sales', erpProductThumbs: 'sales',
  erpFamilies: 'manager', erpFamilyApply: 'manager', erpFamilyClear: 'manager',
  erpNotes: 'sales', erpNoteAdd: 'sales', erpNoteVoid: 'manager', erpNoteFileUrl: 'sales',
  erpExport: 'manager', erpImport: 'manager',
  erpPlatform: 'sales', erpPlatformCreate: 'sales', erpPlatformSuspend: 'sales', erpPlatformOwnerReset: 'sales', erpPlatformErrors: 'sales', erpPlatformJoint: 'sales',
  erpJoint: 'sales', erpJointCatalog: 'sales', erpJointStart: 'shareholder', erpJointProduct: 'sales', erpJointRecvCatalog: 'sales', erpJointReceive: 'sales', erpJointAsk: 'sales', erpJointSend: 'sales', erpJointGot: 'sales', erpJointAskAct: 'sales', erpJointMove: 'sales', erpJointAdjust: 'shareholder', erpJointBook: 'shareholder', erpJointSettings: 'shareholder', erpJointAgree: 'shareholder', erpJointCard: 'shareholder', erpJointStatementPdf: 'shareholder', erpRestockOffers: 'sales', erpRestockStart: 'sales', erpRestockList: 'sales', erpRestockCancel: 'sales', erpPlatformJointCopy: 'sales',
  erpUsers: 'shareholder', erpUserInvite: 'shareholder', erpUserSet: 'shareholder', erpUserPowers: 'shareholder', erpUserResend: 'shareholder', erpSessions: 'sales', erpSessionEnd: 'sales', erpSignOutAll: 'sales',
  erpJobs: 'sales', erpJob: 'sales', erpJobOpen: 'sales', erpJobSave: 'sales', erpJobPay: 'manager',
  erpSerialSetup: 'manager', erpSerialsAdd: 'manager', erpSerialsFor: 'sales', erpSerialLookup: 'sales', erpSerialWarranty: 'shareholder',
  erpCapital: 'shareholder', erpCapitalHolderSave: 'shareholder', erpCapitalHolderEnd: 'shareholder',
  erpCapitalEntryAdd: 'shareholder', erpCapitalEntryVoid: 'shareholder', erpCapitalClose: 'shareholder', erpCapitalReopen: 'shareholder',
  erpExpenses: 'shareholder', erpExpenseAdd: 'shareholder', erpExpenseVoid: 'shareholder',
  erpExpenseItemSave: 'shareholder', erpExpenseItemEnd: 'shareholder',
  erpExpenseFixedPay: 'shareholder', erpExpenseRecurringSet: 'shareholder',
  erpExpenseExport: 'shareholder',
  // redesign phase 4: own categories, receipts, the month behind the P&L, partnership
  erpExpenseCategory: 'shareholder', erpExpenseReceipt: 'shareholder', erpExpenseReceiptUrl: 'shareholder',
  erpPnlMonth: 'shareholder',
  // redesign phase 5
  erpSecurity: 'shareholder', erpPartnerCompany: 'shareholder',
  // redesign phase 6
  erpReceiveMatch: 'manager', erpReceiveRead: 'manager', erpReceiveLearn: 'manager', erpAiReader: 'sales', erpAiReaderSet: 'sales', erpAiReaderTest: 'sales', erpProductSuggest: 'manager', erpCatalogue: 'sales', erpCatalogueAct: 'sales', erpAssistant: 'sales', erpChatHistory: 'sales', erpChatClear: 'sales', erpPushList: 'manager', erpPushRulesSave: 'shareholder', erpAdDraft: 'shareholder', erpSocialPosts: 'sales', erpSocialSave: 'sales', erpSocialUpload: 'sales', erpSocialPhotos: 'sales', erpSocialCaptions: 'sales', erpSocialAct: 'sales', erpSocialAssets: 'sales', erpSocialCard: 'sales', erpSocialAiPhoto: 'sales', erpSocialFlowJobs: 'shareholder', erpSocialFlowDone: 'shareholder', erpAdDaily: 'sales', erpSocialScript: 'sales', erpSocialVideo: 'sales', erpSocialAssetAct: 'sales', erpSocialClipRequest: 'sales', erpSocialWebPhotos: 'manager', erpSocialAiModels: 'shareholder', erpSocialRules: 'sales', erpSocialPexels: 'shareholder', erpSocialInspo: 'sales', erpSocialLearn: 'sales', erpSocialNet: 'sales', erpSocialNetStart: 'shareholder', erpSocialNetToken: 'shareholder', erpSocialNetOff: 'shareholder', erpAds: 'manager', erpAdProfit: 'manager', erpFactory: 'manager', erpTaste: 'manager', erpTasteNote: 'shareholder', erpTasteSet: 'shareholder', erpTasteReset: 'shareholder', erpTasteForget: 'shareholder', erpFactorySet: 'shareholder', erpFactoryAct: 'manager', erpAdsSettings: 'shareholder', erpAdsInterests: 'manager', erpAdsAudience: 'shareholder', erpAdsPlan: 'manager', erpAdsAct: 'manager', erpSocialBridges: 'sales', erpSocialBridgeAdd: 'shareholder', erpSocialBridgeConnect: 'shareholder', erpSocialBridgeRefresh: 'manager', erpSocialBridgeRemove: 'shareholder', erpCreators: 'shareholder', erpCreatorSave: 'shareholder', erpCreatorShip: 'shareholder', erpCreatorPost: 'shareholder', erpCreatorProject: 'shareholder', erpCreatorRemove: 'shareholder', erpCreatorPortalLink: 'shareholder', erpSponsorLink: 'shareholder', erpCreatorRequests: 'shareholder', erpCreatorDecide: 'shareholder', erpCreatorEvents: 'shareholder', erpYoutubeKey: 'shareholder', erpCreatorRefresh: 'shareholder', erpCreatorProgramme: 'shareholder', erpCreatorInvite: 'shareholder', erpCreatorApprove: 'shareholder', erpCreatorLinkTo: 'shareholder', erpCreatorCatalog: 'shareholder', erpCreatorSources: 'shareholder', erpCreatorClaims: 'shareholder', erpCreatorReplace: 'shareholder', erpCreatorCatalogSet: 'shareholder', erpCreatorCatalogAdd: 'shareholder', erpCreatorCatalogRemove: 'shareholder', erpCreatorPreview: 'shareholder',
  erpApps: 'sales', erpAppSet: 'owner', erpAppQr: 'sales', erpFeedback: 'sales', erpFeedbackSend: 'sales', erpFeedbackSet: 'sales',
  erpCustomerList: 'sales', erpAlerts: 'manager', erpConnections: 'shareholder', erpGoogle: 'shareholder', erpSheet: 'shareholder', erpRestorePreview: 'owner', erpRestore: 'owner', erpWebMatches: 'manager', erpInstalls: 'sales', erpInstallInvite: 'sales', erpInstallSet: 'sales', erpInstallRetry: 'sales', erpInstallUpdate: 'sales', erpInstallToken: 'sales', erpMyUpdates: 'shareholder', erpLeads: 'sales', erpLeadForms: 'sales', erpAiBrain: 'shareholder', erpReceipts: 'manager', erpUndoReceipt: 'manager', erpSkillSuggest: 'shareholder', erpSkillSuggestDismiss: 'shareholder', erpWatchSiteAction: 'shareholder', erpBrainStart: 'shareholder', erpWatchFixDecide: 'shareholder', erpBrief: 'shareholder', erpBriefDecide: 'shareholder', erpBriefRunNow: 'shareholder', erpBriefSettings: 'shareholder', erpBrain: 'shareholder', erpBrainDraft: 'shareholder', erpBrainSave: 'shareholder', erpBrainFact: 'shareholder', erpEngineSwitch: 'shareholder', erpEngineScheduleSave: 'shareholder', erpEngineScheduleRun: 'shareholder', erpWatch: 'shareholder', erpWatchTargetSave: 'shareholder', erpWatchIssueAct: 'shareholder', erpWatchRunNow: 'shareholder', erpWatchReport: 'owner', erpEngine: 'shareholder', erpEngineJob: 'shareholder', erpEngineAsk: 'shareholder', erpEngineCancel: 'shareholder', erpEngineRetry: 'shareholder', erpEngineRate: 'shareholder', erpEngineDecide: 'shareholder', erpEngineClaim: 'owner', erpEngineTool: 'owner', erpEngineStep: 'owner', erpEngineDone: 'owner', erpSkills: 'shareholder', erpSkillLibraryInstall: 'shareholder', erpSkillPreview: 'shareholder', erpSkillInstall: 'shareholder', erpSkillSet: 'shareholder', erpSkillRemove: 'shareholder', erpSkillCheckUpdates: 'shareholder', erpSkillUpdate: 'shareholder', erpSkillTrending: 'shareholder', erpAiBrainSet: 'shareholder', erpAiBrainKey: 'shareholder', erpAiBrainModels: 'shareholder', erpAiBrainTest: 'shareholder', erpLeadFormsSet: 'manager', erpLeadResearch: 'manager', erpLeadUpsert: 'sales', erpLeadAct: 'sales', erpLeadHarvest: 'manager', erpLeadFind: 'manager', erpLeadCapture: 'sales', erpLeadImport: 'manager', erpMyUpdateToken: 'owner', erpMyUpdateRun: 'owner', erpInstallDomain: 'sales', erpInstallPwLink: 'sales', erpInstallBridge: 'sales', erpBrand: 'sales', erpBrandSet: 'sales', erpInstallHealth: 'sales', erpNews: 'sales', erpNewsAdd: 'sales', erpNewsEnd: 'sales', erpComplianceView: 'sales', erpComplianceLog: 'sales', erpProviderKey: 'shareholder', erpMarket: 'sales', erpMarketMine: 'shareholder', erpMarketSave: 'shareholder', erpMarketAsk: 'sales', erpMarketRequests: 'sales', erpMarketQuote: 'sales', erpMarketAccept: 'sales', erpMarketInvoice: 'sales', erpMarketReceive: 'sales', erpMarketClose: 'sales', erpMarketRate: 'sales', erpMarketHints: 'sales', erpMarketNames: 'sales', erpWanted: 'sales', erpWantedPost: 'sales', erpWantedClose: 'sales', erpWantedOffer: 'sales', erpMarketWaiting: 'sales', erpMarketTold: 'sales', erpInvoiceDesign: 'sales', erpInvoiceDesignSave: 'sales', erpInvoicePreview: 'sales', erpInvoiceSamplePdf: 'sales', erpInvoiceQrUpload: 'sales', erpWarrantyRules: 'sales', erpWarrantyRuleSave: 'sales', erpWarrantyRuleApply: 'sales', erpWarrantyRuleRemove: 'sales', erpSerialBulkSet: 'sales', erpWarrantyCard: 'sales', erpMyLink: 'sales', erpPassportSync: 'sales', erpPassportShowSeller: 'shareholder', erpPlatformRegister: 'sales', erpPlatformRegisterRemove: 'sales', erpPlatformLiteBlock: 'sales', erpPlatformDoctor: 'sales', erpPlatformDoctorCase: 'sales', erpPlatformDoctorSettings: 'sales', erpPlatformDoctorTipRemove: 'sales', erpPlatformCommunity: 'sales', erpPlatformIdeaSet: 'sales', erpPlatformUpdateAdd: 'sales', erpPlatformUpdateRemove: 'sales', erpPlatformGuideSet: 'sales', erpLoyalty: 'sales', erpLoyaltySave: 'manager', erpCustomerPoints: 'sales', erpPointsAdjust: 'manager', erpConsentSet: 'sales', erpRefillDue: 'sales', erpReminderSent: 'sales', erpDeliveryHistory: 'sales', erpDeliveryHistoryMany: 'sales', erpLoyaltyBackfill: 'manager', erpBoard: 'sales', erpBoardOffer: 'sales', erpBoardWithdraw: 'sales', erpBoardTake: 'sales', erpPlatformDesign: 'sales', erpPlatformDesignAct: 'sales', erpResellerProgramme: 'manager', erpResellerProgrammeSave: 'shareholder', erpResellerLinkSet: 'manager', erpResellerAccept: 'manager', erpResellerDecline: 'manager', erpResellerSlip: 'sales', erpResellerBook: 'sales', erpResellerPay: 'shareholder', erpResell: 'sales', erpResellJoin: 'manager', erpResellOrder: 'sales', erpResellCancel: 'sales', erpResellReceived: 'shareholder', erpPrintKit: 'sales', erpPrintSettingsSave: 'manager', erpPrinterSave: 'manager', erpSpools: 'sales', erpSpoolOpen: 'sales', erpSpoolSet: 'sales', erpPrintCost: 'sales', erpPrintJobs: 'sales', erpPrintJob: 'sales', erpPrintJobSave: 'sales', erpPrintRequests: 'sales', erpPrintRequestAnswer: 'sales', erpPrintRequestJob: 'sales', erpCodCollected: 'sales', erpRecovery: 'owner', erpEmergencyLink: 'owner', erpOwnerChange: 'owner', erpOwnerChangeAnswer: 'owner', erpOwnerChanges: 'owner', erpOwnerChangeCancel: 'owner', erpBusinessDelete: 'owner', erpBusinessesDeleted: 'sales', erpBusinessRestore: 'sales', erpConnStatus: 'sales', erpParcelLabels: 'sales', erpDeliveryOptions: 'sales', erpDeliveryOptionsSave: 'manager', erpWebMatchSet: 'manager', erpWebMatchClear: 'manager', erpShopKey: 'shareholder', erpSheetCreate: 'shareholder', erpSheetStop: 'shareholder', erpSheetSyncNow: 'shareholder', erpGoogleStart: 'shareholder', erpGoogleDisconnect: 'shareholder', erpGoogleCopyAll: 'shareholder', erpQuotePdfSave: 'sales', erpWebsiteSet: 'shareholder', erpWebsiteTest: 'shareholder', erpWebsiteSync: 'shareholder', erpRisks: 'manager', erpAlertRules: 'shareholder', erpAlertRulesSave: 'shareholder', erpAlertPhone: 'shareholder',
  // access by private link
  erpAccessKeys: 'shareholder', erpAccessKeyNew: 'shareholder', erpAccessKeyRevoke: 'shareholder',
  // the list view (look 2); each list checks its own role as well
  erpListView: 'sales',
  erpSetLook: 'sales', erpSetFdPrefs: 'sales', erpSetLang: 'sales', erpProfile: 'sales', erpProfileSave: 'sales', erpBg: 'sales', erpBgSave: 'manager', erpBgOff: 'sales', erpGame: 'sales', erpGameSet: 'shareholder', erpGameMine: 'sales', erpArena: 'sales', erpArenaResult: 'sales', erpArenaWorldSet: 'shareholder', erpWooConnectStart: 'shareholder', erpFighters: 'sales', erpFightersSet: 'shareholder', erpFighterMine: 'sales', erpFighterRemove: 'sales', erpDocLang: 'sales', erpBnWords: 'sales', erpBnWordsSet: 'manager',
  erpFreezeSaleCosts: 'shareholder',
  // currencies (plan A5)
  erpCurrencies: 'manager', erpCurrencySave: 'manager',
  // suppliers and what is owed to them (plan A4)
  erpSuppliers: 'manager', erpSupplierPage: 'manager', erpSupplierSave: 'manager', erpSupplierBill: 'shareholder',
  erpSupplierPay: 'shareholder', erpSupplierVoid: 'shareholder',
  // money accounts (plan A3)
  erpPayMethods: 'sales', erpCashBook: 'shareholder', erpCashSetup: 'shareholder', erpCashAccountSave: 'shareholder', erpCashMapSave: 'shareholder',
  erpCashTransfer: 'shareholder', erpCashAdjust: 'shareholder', erpCashMoveVoid: 'shareholder', erpCashReassign: 'shareholder', erpCashPlaceMany: 'shareholder',
  erpPartnership: 'shareholder', erpPartnerStock: 'shareholder', erpSharedStock: 'manager', erpPoolCatalog: 'sales',
  erpPoolCreate: 'shareholder', erpPoolInvite: 'shareholder', erpPoolJoin: 'shareholder', erpPoolEntryAdd: 'shareholder',
  erpPoolEntryRemove: 'shareholder', erpPoolClose: 'shareholder', erpPoolTier: 'shareholder', erpPoolShare: 'shareholder',
  erpPartnerDeal: 'shareholder',
  erpBookParcel: 'manager', erpParcelPreview: 'manager', erpBookedParcels: 'manager', erpExpressLink: 'sales', erpCheckDeliveries: 'manager',
  erpParcelHandled: 'manager', erpParcelPutBack: 'manager',
  erpCourierSetKeys: 'shareholder', erpCourierKeyStatus: 'manager', erpCourierTest: 'shareholder',
  erpBackupStatus: 'shareholder', erpBackupRun: 'shareholder', erpSfReconDecide: 'shareholder',
  erpSettleDue: 'manager', erpCustomerAccount: 'sales', erpPayReasons: 'manager',
  erpTakeAdvance: 'manager', erpCustomerCredit: 'sales',
  erpResetCode: 'shareholder', erpDevices: 'shareholder',
  erpAllowDevice: 'shareholder', erpDenyDevice: 'shareholder',
  erpRevokeDevice: 'shareholder',
  erpAccessWarning: 'shareholder', erpBusinessLinks: 'shareholder',
  erpAdmin: 'shareholder',
  erpAiKeys: 'shareholder', erpAiKeyCreate: 'shareholder', erpAiKeySet: 'shareholder',
  erpLeadsAdd: 'manager', erpLeadRemove: 'manager', erpCampaignPause: 'manager',
  erpEvoStopHook: 'shareholder',
  erpCampMsgSave: 'manager', erpCampGroupSave: 'manager', erpLeadSave: 'manager',
  erpCampaignRetry: 'manager', erpEvoSendTest: 'manager',

  // ownership: creating businesses and handing out links
  erpCreateBusiness: 'owner', erpDeployBusiness: 'owner',
  erpCheckBusinessSheet: 'owner', erpPrepareTemplate: 'owner',
  erpForgetBusiness: 'owner',
  // tooldoor-1: the app door (handlers/tools.js)
  erpTools: 'owner', erpToolsStatus: 'owner', erpToolSet: 'owner', erpToolTest: 'owner', erpShortLink: 'manager', erpShortenText: 'manager', erpShortLinks: 'manager', erpShortsMake: 'owner', erpShortsJobs: 'owner',
  // ship-1: the vendor shipment business (kind 'cargo') - everyone in it works shipments; the handler checks the kind
  erpShips: 'sales', erpShip: 'sales', erpShipFind: 'sales', erpShipNew: 'sales', erpShipItems: 'sales', erpShipStep: 'sales',
  erpShipCarrier: 'sales', erpShipAir: 'sales', erpShipCheck: 'sales', erpShipMoney: 'manager', erpShipReturn: 'sales',
  erpShipPeople: 'sales', erpShipPerson: 'sales', erpShipPersonSave: 'sales',
  erpShipNotify: 'sales', erpShipNotes: 'sales', erpShipNotifySave: 'manager', erpShipNotifySend: 'manager',
  erpShipTeam: 'sales', erpShipTeamSave: 'manager', erpShipShare: 'sales',
  erpShipJoinLink: 'sales', erpShipPortalLink: 'sales', erpShipRequests: 'sales', erpShipRequestSet: 'sales', erpShipRequestMake: 'sales',
  erpShipGuides: 'sales', erpShipGuideSave: 'manager', erpShipMeetNote: 'sales',
  erpShipTicketRead: 'sales', erpShipTicketFile: 'sales', erpShipTicketApply: 'manager', erpShipFlights: 'sales',
  erpShipBagAdd: 'sales', erpShipBagRemove: 'sales', erpShipBags: 'sales', erpShipBag: 'sales', erpShipBagNew: 'sales', erpShipBagSave: 'sales', erpShipBagReplace: 'manager', erpShipBagPhoto: 'sales',
  erpShipStock: 'sales', erpShipGoods: 'sales', erpShipPlaceSave: 'manager', erpShipStockIn: 'sales', erpShipStockMove: 'sales', erpShipStockFix: 'manager', erpShipStockArrive: 'sales',
  erpShipParcels: 'sales', erpShipParcel: 'sales', erpShipParcelFee: 'sales', erpShipParcelHand: 'sales',
  erpBxRfq: 'owner', erpBxRfqGet: 'owner', erpBxRfqSet: 'owner', erpBxRfqConnect: 'owner',   // bx-rfq-1: benndar.com buyer requests, owner only
  erpShipTrack: 'sales', erpShipTrackSend: 'sales',   // bx-track-1: the handler lets only the owner / shareholders / platform admin in
  erpShipToShop: 'sales', erpShipSends: 'sales', erpShipShopIncoming: 'sales', erpShipShopReceive: 'manager',
};

// Calls that only read (ERP_READS, ERP.js:168). Every other call is taken to
// have changed the books, and throws the kept dashboard away.
export const ERP_READS = /^(erpBxRfq|erpBxRfqGet|erpShipTrack|erpSocialFlowJobs|erpStudioManual|erpStudioManualSources|erpStudioManualLibrary|erpShipParcels|erpShipParcel|erpShipSends|erpShipShopIncoming|erpShipStock|erpShipGoods|erpClinicRx|erpClinicRxHtml|erpClinicRxPdf|erpClinicRxList|erpClinicRxProducts|erpClinicConnectState|erpClinicConnectQr|erpClinic|erpClinicSlots|erpClinicPatients|erpClinicPatient|erpClinicPhotoUrl|erpShipFlights|erpShipTicketFile|erpShipRequests|erpShipGuides|erpShipTeam|erpShipNotify|erpShipNotes|erpShipBags|erpShipBag|erpShips|erpShip|erpShipFind|erpShipPeople|erpShipPerson|erpStudio|erpStudioRules|erpStudioVideoUrl|erpContentSchedule|erpContentPostView|erpBrandDeskPostView|erpBrandDeskLine|erpContentDrafts|erpContentSeries|erpContentPosts|erpContentChannels|erpContentDesk|erpContentVideoUrl|erpVideoShots|erpBrandDeskInbox|erpBrandDeskThread|erpBrandDeskSaved|erpBrandDeskAudio|erpBrandDeskChannels|erpBrandDeskSites|erpBrandDeskCritiques|erpBrandDeskResults|erpBrandDeskCockpit|erpBrandDeskReels|erpBrandDeskRoutine|erpBrandDeskPlan|erpBrandDeskFit|erpBrandDeskDoc|erpBrandDeskCycles|erpBrandDeskSeries|erpBrandDeskVoiceIdeas|erpBrandDeskStyles|erpBrandDeskAudience|erpBrandDeskLi|erpBrandDeskMedia|erpBrandDeskNews|erpBrandDeskNotes|erpBrandDeskListen|erpBrandDeskCards|erpBrandDeskDrafts|erpBrandDeskSettings|erpBrandDeskLint|erpResellerProgramme|erpResellerSlip|erpInvoiceSamplePdf|erpJointStatementPdf|erpCheckBusinessSheet|erpCourierTest|erpCrm|erpCrmTimeline|erpCrmViews|erpCrmFields|erpCrmCompanies|erpCrmCompany|erpCrmDupes|erpCrmDupCheck|erpCrmEvents|erpCrmHooks|erpCrmRules|erpCrmBin|erpCrmCalendar|erpTools|erpToolsStatus|erpToolTest|erpShortLinks|erpShortsJobs|erpHolds|erpHoldGet|erpPhoneAlerts|erpWaNumbers|erpBrandDesk|erpBrandDeskShorts|erpBrandDeskVideos|erpBrandDeskPeople|erpBrandDeskIdeas|erpBrandDeskBoard|erpShipmentRepriceCheck|erpReceivePreview|erpSeo|erpReceipts|erpBrief|erpBrain|erpWatch|erpEngine|erpEngineJob|erpSkills|erpAiBrain|erpAiBrainModels|erpLeadForms|erpLeads|erpLeadFind|erpLeadCapture|erpMyUpdates|erpPixel|erpLandingPages|erpLandingDrafts|erpOrderShield|erpSocialBridges|erpAds|erpAdProfit|erpFactory|erpTaste|erpAdsInterests|erpSocialNet|erpSocialLearn|erpSocialAiModels|erpSocialAssets|erpSocialPosts|erpSocialPhotos|erpInboxDigest|erpJointRecvCatalog|erpSitePages|erpBalanceSheet|erpProductFields|erpProductAi|erpMetaConnect|erpInboxFeatureMap|erpBookings|erpInboxExport|erpInbox|erpInboxOpen|erpInboxChannels|erpChatOrders|erpInboxStats|erpAiWork|erpCommissionSales|erpLineMargins|erpFdCards|erpFd19Profit|erpFdInventory|erpFd22Analytics|erpNavigator|erpSellers|erpFollowups|erpCustomerInsight|erpPreorders|erpCashUps|erpAskingPrices|erpSystemCheck|erpAnalytics|erpCommission|erpHolding|erpLotFunding|erpShipments|erpShipment|erpLots|erpFdHead|erpFdDash|erpReceiveMatch|erpAiReader|erpProductSuggest|erpCatalogue|erpChatHistory|erpPushList|erpCreators|erpCreatorPortalLink|erpSponsorLink|erpCreatorRequests|erpCreatorEvents|erpCreatorProgramme|erpCreatorPreview|erpCreatorCatalog|erpCreatorSources|erpCreatorClaims|erpApps|erpAppQr|erpFeedback|erpRestockOffers|erpRestockList|erpBundle|erpHello|erpMe|erpCatalog|erpSales|erpDues|erpCustomers|erpPnl|erpMoney|erpToday|erpDaySales|erpProduct|erpLookupCustomer|erpCustomerAccount|erpCustomerStatement|erpCustomerCredit|erpStatementPdf|erpWebOrders|erpWebOrderInvoices|erpCampaignAudience|erpCampaignList|erpCampaignGet|erpEvoStatus|erpEvoQr|erpBrandLogo|erpQuoteBoot|erpQuoteList|erpQuoteGet|erpQuoteAsset|erpExpenses|erpExpenseExport|erpCapital|erpBackupStatus|erpAiKeys|erpGetTheme|erpSetTheme|erpBusinesses|erpStockHistory|erpReorderPlan|erpPoList|erpSfPayouts|erpSfPayoutLines|erpBookedParcels|erpParcelPreview|erpReturnPreview|erpInvoicePdf|erpSettingsFull|erpSettingsLists|erpFormOptions|erpCostBook|erpAdmin|erpPeople|erpDevices|erpCourierKeyStatus|erpPayReasons|erpSelfTest|erpDiscontinued|erpAccessWarning|erpBusinessLinks|erpLookupUsage|erpRecentInvoices|erpCourier|erpWaProductPdf|erpProductListShare|erpShareFile|erpDashboardData|erpInvoice|erpCustomerPage|erpSearch|erpProductPage|erpPnlMonth|erpExpenseReceiptUrl|erpPartnership|erpPartnerStock|erpSecurity|erpCustomerList|erpAlerts|erpAccessKeys|erpListView|erpCurrencies|erpSharedStock|erpPoolCatalog|erpProductThumbs|erpProductPhotoUrl|erpFamilies|erpNotes|erpNoteFileUrl|erpSerialsFor|erpSerialLookup|erpJobs|erpJob|erpUsers|erpSessions|erpPlatform|erpPlatformErrors|erpJoint|erpJointCatalog|erpJointCard|erpRisks|erpAlertRules|erpConnections|erpWebsiteTest|erpGoogle|erpSheet|erpRestorePreview|erpWebMatches|erpDeliveryOptions|erpParcelLabels|erpConnStatus|erpRecovery|erpOwnerChange|erpOwnerChanges|erpBusinessesDeleted|erpBnWords|erpProfile|erpBg|erpGame|erpArena|erpFighters|erpInstalls|erpBrand|erpNews|erpComplianceLog|erpProviderKey|erpMarket|erpMarketMine|erpMarketRequests|erpMarketHints|erpMarketNames|erpWanted|erpInvoiceDesign|erpInvoicePreview|erpWarrantyRules|erpWarrantyCard|erpMyLink|erpPlatformRegister|erpPlatformDoctor|erpPlatformCommunity|erpMarketWaiting|erpLoyalty|erpCustomerPoints|erpRefillDue|erpDeliveryHistory|erpDeliveryHistoryMany|erpBoard|erpPlatformDesign|erpResell|erpPrintKit|erpPrintJobs|erpPrintJob|erpPrintCost|erpSpools|erpPrintRequests|erpCashBook|erpPayMethods|erpSuppliers|erpSupplierPage|erpCurrencies)$/;

// crit8-nav (10 Nov 2026): calls that only read when sent without a change (their list form:
// the Inbox tabs, Saved replies, Features, Plans, the document language) and write with one. The list form is a read (no activity-log row such as 'Switched Inbox features' for merely looking, the kept dashboard stays, no
// one-time key stored); the form with a change stays a write. The page has the same rule (app.html SRV_READ_WHEN).
// erpTool and erpBrainFact are not here: every branch of them changes data.
const onlyKeys = (ok) => (a) => a === undefined || a === null ||
  (typeof a === 'object' && !Array.isArray(a) && Object.keys(a).every((k) => k === 'opKey' || ok.includes(k)));
export const ERP_READ_WHEN = {
  erpSavedReplies: onlyKeys(['suggest', 'adapt', 'conv']),
  erpInboxFeatures: onlyKeys([]),
  erpPlatformInboxPlan: onlyKeys([]),
  erpInboxComments: onlyKeys([]),
  erpInboxFollowups: onlyKeys([]),
  erpInboxGroups: onlyKeys([]),
  erpInboxKb: onlyKeys(['test']),
  erpInboxLeads: onlyKeys(['open']),
  erpInboxTasks: onlyKeys([]),
  erpShopOffers: onlyKeys([]),
  erpInboxBroadcasts: onlyKeys(['gap']),
  erpSocialInspo: onlyKeys([]),
  erpSocialRules: onlyKeys([]),
  erpAgentDesk: (a) => onlyKeys([])(a) || (onlyKeys(['action'])(a) && a.action === 'list'),
  erpDocLang: (a) => a === undefined || a === null || a === '',
};
/** Does this call (with these arguments) only read? */
export function isReadCall(name, args) {
  if (ERP_READS.test(name)) return true;
  const f = ERP_READ_WHEN[name];
  if (!f) return false;
  try { return !!f(Array.isArray(args) ? args[0] : undefined); } catch (_) { return false; }
}

// 27 Oct 2026 (owner's rule, twice): a shareholder is the owner's equal - every screen, every action, users, keys and
// connections included. Still 'owner' above: deleting the business, changing the owner, the owner's own recovery,
// going back to a backup, the provider's calls (platform, businesses, app switches, self-update) and the machines'.
// ---- abilities per person (058_user_powers.sql) -----------------------------------------------
// Each ability is a group of calls that share one minimum role (the ability's `min`). A person
// gets it from their role, unless the owner switched it on or off for them (memberships.powers).
// An owner always has everything. Calls outside every ability keep the plain role rule.
export const ERP_POWERS = [
  { id: 'dash', label: 'Dashboard', help: 'The dashboard with sales, profit and stock value', min: 'shareholder',
    calls: ['erpDashboardData', 'erpFdDash'] },
  { id: 'costs', label: 'Product cost', help: 'Buying prices, the cost page, currency rates', min: 'manager',
    calls: ['erpCostBook', 'erpSaveCostRows', 'erpSaveCostSettings', 'erpCurrencySave', 'erpShipments', 'erpShipment', 'erpLots', 'erpShipmentLateCost', 'erpShipmentCostVoid', 'erpShipmentReprice', 'erpShipmentRepriceCheck'] },
  { id: 'lists', label: 'Settings: drop-down lists', help: 'Categories, brands, payment methods', min: 'manager',
    calls: ['erpSettingsFull', 'erpLookupAdd', 'erpLookupRemove'] },
  { id: 'profit', label: 'Profitability', help: 'Profit and loss, month by month', min: 'shareholder',
    calls: ['erpPnl', 'erpPnlMonth'] },
  { id: 'expenses', label: 'Expenses', help: 'See and add expenses', min: 'shareholder',
    calls: ['erpExpenses', 'erpExpenseAdd', 'erpExpenseReceipt', 'erpExpenseReceiptUrl', 'erpExpenseExport',
      'erpExpenseItemSave', 'erpExpenseItemEnd', 'erpExpenseFixedPay', 'erpExpenseRecurringSet'] },
  { id: 'stock', label: 'Stock and receiving', help: 'Receive goods, adjust and count stock', min: 'manager',
    calls: ['erpReceiveStock', 'erpReceiveShipment', 'erpReceivePreview', 'erpAdjustStock', 'erpStockHistory', 'erpStockCount',
      'erpReorderPlan', 'erpSerialsAdd', 'erpSerialSetup'] },
  { id: 'suppliers', label: 'Suppliers and purchase orders', help: 'Suppliers, place and receive orders', min: 'manager',
    calls: ['erpSuppliers', 'erpSupplierPage', 'erpSupplierSave', 'erpPoCreate', 'erpPoList', 'erpPoClose', 'erpPoStage',
      'erpPoArrive', 'erpPoLineClose', 'erpPoDiffDecide'] },
  { id: 'weborders', label: 'Web orders and parcels', help: 'Website orders, courier parcels, courier payouts', min: 'manager',
    calls: ['erpWebOrders', 'erpEnterWebOrder', 'erpMarkWebOrderEntered', 'erpWebOrderInvoices', 'erpLinkWebOrder',
      'erpWebMatches', 'erpBookParcel', 'erpParcelPreview', 'erpBookedParcels', 'erpCheckDeliveries',
      'erpParcelHandled', 'erpParcelPutBack', 'erpCourier', 'erpSfPayouts', 'erpSfPayoutLines', 'erpSfConfirmMatches'] },
  { id: 'campaigns', label: 'Campaigns', help: 'WhatsApp campaigns and leads', min: 'manager',
    calls: ['erpCampaignAudience', 'erpCampaignCreate', 'erpCampaignGet', 'erpCampaignList', 'erpCampaignMark',
      'erpCampaignOptOut', 'erpCampaignPause', 'erpCampaignRetry', 'erpLeadsAdd', 'erpLeadRemove', 'erpLeadSave',
      'erpCampMsgSave', 'erpCampGroupSave', 'erpEvoSendTest', 'erpEvoCampaignStart', 'erpEvoSendBatch', 'erpEvoUpload',
      'erpWaProductPdf', 'erpProductListShare', 'erpShareFile', 'erpEvoStatus'] },
  { id: 'products', label: 'Add and edit products', help: 'New products, prices, photos, Excel in and out', min: 'manager',
    calls: ['erpSaveProduct', 'erpProductAiSave', 'erpProductSizes', 'erpSetProductStatus', 'erpProductPhoto', 'erpFamilies', 'erpFamilyApply',
      'erpFamilyClear', 'erpExport', 'erpImport'] },
  { id: 'returns', label: 'Returns and invoice fixes', help: 'Take goods back, cancel or correct a saved invoice', min: 'manager',
    calls: ['erpReturnPreview', 'erpReturnGoods', 'erpFixInvoice', 'erpCancelInvoice'] },
  { id: 'dues', label: 'Dues and payments', help: 'Customer dues, take payments and advances', min: 'manager',
    calls: ['erpDues', 'erpRecordPayment', 'erpSettleDue', 'erpTakeAdvance', 'erpPayReasons'] },
  // 15 Oct 2026: who reads and answers the customer chats - everyone by default, the owner switches it per person
  { id: 'inbox', label: 'Inbox: see chats and reply', help: 'Read customer chats, reply, take orders and bookings from a chat. Which pages each person hears is set in Inbox > Team.', min: 'sales',
    calls: ['erpInbox', 'erpInboxOpen', 'erpInboxSend', 'erpInboxMode', 'erpInboxContact', 'erpInboxAssist', 'erpInboxTasks', 'erpChatOrders', 'erpChatOrderAct',
      'erpInboxComments', 'erpBookings', 'erpBookingAct'] },
  // 15 Oct 2026: the owner's manager does every job the owner does, without seeing how the business is doing.
  { id: 'act', label: 'Every action, like the owner', help: 'Void invoices, refunds, pay suppliers, expenses, commission, held stock - all the owner can do. Still no dashboard, profit, revenue, cash balances or capital; never users or security.', min: 'owner',
    calls: [] },
];
export const POWER_OF_CALL = {};
ERP_POWERS.forEach((p) => p.calls.forEach((c) => {
  if (ERP_ALLOW[c] !== p.min) throw new Error('allow.js: ' + c + ' is ' + ERP_ALLOW[c] + ', its ability ' + p.id + ' is ' + p.min);
  POWER_OF_CALL[c] = p.id;
}));

/** Is this ability on for this session ({role, powers})? */
export function powerOn(s, id) {
  if (!s) return false;
  if (normRole(s.role) === 'owner') return true;
  const p = ERP_POWERS.find((x) => x.id === id);
  if (!p) return false;
  const o = s.powers && s.powers[id];
  if (o === true || o === false) return o;
  if (id !== 'act' && !FIGURE_POWERS.includes(id) && actsAsOwner(s)) return true;
  return roleAtLeast(s.role, p.min);
}

// ---- 'act': every action like the owner, but no figures and no say over people or keys -----
// The abilities that show how the business is doing stay with the role (or their own switch).
export const FIGURE_POWERS = ['dash', 'profit'];
// Calls an acting person still may not make: the business's figures, and who may do what.
export const NOT_ACT = new RegExp('^erp(' + [
  'Balance[A-Za-z]*', 'DashboardData', 'FdDash', 'Fd22Analytics', 'Analytics', 'Pnl', 'PnlMonth', 'Money', 'Cash[A-Za-z]*', 'Capital[A-Za-z]*',
  'Holding[A-Za-z]*', 'LotFund[A-Za-z]*', 'InvestorLink[A-Za-z]*', 'Partner[A-Za-z]*', 'Pool[A-Za-z]*',
  'Joint(Settings|Agree|Card|StatementPdf)', 'FreezeSaleCosts',
  'User[A-Za-z]*', 'Security', 'People', 'AddPerson', 'RevokePerson', 'ResetCode', 'Devices', '(Approve|Allow|Deny|Revoke)Device',
  'AccessWarning', 'BusinessLinks', 'Admin', 'AccessKey[A-Za-z]*', 'Recovery', 'EmergencyLink', 'OwnerChange[A-Za-z]*',
  'BusinessDelete', 'Restore[A-Za-z]*', 'Backup[A-Za-z]*', 'AiKey[A-Za-z]*', 'ProviderKey', 'CreateBusiness', 'DeployBusiness',
  'CheckBusinessSheet', 'PrepareTemplate', 'ForgetBusiness', 'Platform[A-Za-z]*', 'AppSet', 'Connections', 'Google[A-Za-z]*',
  'Sheet[A-Za-z]*', 'ShopKey', 'Meta[A-Za-z]*', 'Courier(SetKeys|Test)', 'WooConnectStart', 'Website(Set|Test|Sync)',
  'Evo(Setup|Qr|Logout|StopHook)', 'Inbox(ChannelSave|ChannelAct|GoLive|Templates)', 'AiWork', 'BxRfq[A-Za-z]*',
].join('|') + ')$');

/** Does this person have the owner's hand for actions (the 'act' switch)? Never an owner's figures. */
export function actsAsOwner(s) {
  return !!(s && normRole(s.role) !== 'owner' && s.powers && s.powers.act === true);
}

/** The role to judge an ACTION by: 'owner' for someone with the 'act' switch, else their own. */
export function actRole(s) {
  return actsAsOwner(s) ? 'owner' : (s && s.role);
}

/** The one sentence for "you may not": what, and whom to ask (owner 27 Oct 2026: say it plainly, name the way out). */
export const ASK_OWNER = 'If you need this, ask the owner to open it for you (Settings > Users).';
export function noPermission(what) { return 'Your account does not have permission to ' + what + '. ' + ASK_OWNER; }

/** May this session make this call? The ability decides where there is one, else the role. */
export function callAllowed(s, name) {
  const need = ERP_ALLOW[name];
  if (!need) return false;
  const p = POWER_OF_CALL[name];
  if (p) return powerOn(s, p);
  if (actsAsOwner(s) && !NOT_ACT.test(name)) return true;
  return roleAtLeast(s.role, need);
}

/** Every ability, on or off, for the page. */
export function powersMap(s) {
  const out = {};
  ERP_POWERS.forEach((p) => { out[p.id] = powerOn(s, p.id); });
  return out;
}

/** The person's own discount limit if the owner set one, else the role's. */
export function discountCapOf(role, powers) {
  const r = normRole(role);
  if (r === 'owner') return 100;
  const d = powers && Number(powers.discount);
  if (powers && powers.discount !== undefined && powers.discount !== null && powers.discount !== '' && isFinite(d)) return Math.max(0, Math.min(100, d));
  return ERP_DISCOUNT_CAP[r] ?? 0;
}
