// TYPE: Contract
// ROLE: Http stub — solo para que contracts viejos compilen, se migra a modules/*.

pub enum Access { Public, Session, Admin }
pub trait Endpoint {
    const METHOD: &'static str;
    const PATH: &'static str;
    const ACCESS: Access;
}
