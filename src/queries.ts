// Open GraphQL API operations (x-token). Every GraphQL query/mutation string lives here so the
// resource classes hold only behaviour, and field sets aren't duplicated across files.

// ── Field sets ──────────────────────────────────────────────────────────────────
const CONTACT_FIELDS = "id title firstName lastName fullName company";
const PATIENT_FIELDS = "id title firstName lastName fullName email dob gender status";
const USER_FIELDS = "id firstName lastName fullName";
const RELATED_ACCOUNT_FIELDS = "relationshipId relationshipType relationshipLabel deleted contactDetails{relatedAccountId}";

// ── Contacts ──────────────────────────────────────────────────────────────────
export const CONTACT_GET = `query($id:ID!){contact(id:$id){${CONTACT_FIELDS}}}`;
export const CONTACTS_SEARCH = `query($search:String,$pagination:Pagination){contacts(search:$search,pagination:$pagination){data{${CONTACT_FIELDS}} pageInfo{hasMore}}}`;

// ── Users ───────────────────────────────────────────────────────────────────────
export const USER_GET = `query($id:ID!){user(id:$id){${USER_FIELDS}}}`;
export const USERS_LIST = `query($pagination:Pagination){users(pagination:$pagination){data{${USER_FIELDS}} pageInfo{hasMore}}}`;

// ── Patients ──────────────────────────────────────────────────────────────────
export const PATIENT_GET = `query($id:ID!){patient(id:$id){${PATIENT_FIELDS}}}`;
export const PATIENTS_SEARCH = `query($search:String,$pagination:Pagination){patients(search:$search,pagination:$pagination){data{${PATIENT_FIELDS}} pageInfo{hasMore}}}`;
export const PATIENT_RELATIONSHIPS = `query($id:ID!){patient(id:$id){relatedAccounts{${RELATED_ACCOUNT_FIELDS}}}}`;

// addPatientRelationship returns the Patient (PatientResponsePayload), NOT the new relationship's
// id — so we return its relatedAccounts and let the caller recover the new one by account + label.
export const ADD_PATIENT_RELATIONSHIP = `mutation($p:ID!,$t:PatientRelationshipType!,$c:PatientRelationshipContactInput!,$l:String){addPatientRelationship(patientId:$p,relationshipType:$t,contact:$c,relationshipLabel:$l){data{relatedAccounts{${RELATED_ACCOUNT_FIELDS}}}}}`;
export const UPDATE_PATIENT_RELATIONSHIP = `mutation($p:ID!,$r:ID!,$c:PatientRelationshipContactInput!){updatePatientRelationship(patientId:$p,relationshipId:$r,contact:$c){data{id}}}`;
export const REMOVE_PATIENT_RELATIONSHIP = `mutation($p:ID!,$r:ID!){removePatientRelationship(patientId:$p,relationshipId:$r){data{id}}}`;
